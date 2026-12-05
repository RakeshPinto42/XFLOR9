"use client";

import type { FoliateBook, FoliateTocItem } from "foliate-js/view.js";
export type { FoliateBook };
import { isMarkupType, sanitizeBookMarkup } from "./sanitize";

/**
 * Thin wrapper around foliate-js. It owns:
 *  - sanitising every page before render (see sanitize.ts),
 *  - safe external links (http/https only, opened with noopener),
 *  - keyboard and tap-zone page turns inside the book frames,
 *  - reporting position changes, and cleaning up on close.
 * Loaded only on the reader page (dynamic import), so other pages never download it.
 */

export interface TocItem {
  label: string;
  href: string;
  children: TocItem[];
}

export interface ReaderLocation {
  /** CFI of the visible range (start and end). */
  cfi: string;
  fraction: number;
  chapter: string | null;
  chapterHref: string | null;
  /** First words visible on the page (for bookmark labels). */
  text: string;
}

export interface SearchExcerpt {
  pre: string;
  match: string;
  post: string;
}

export type SearchEvent =
  | { kind: "progress"; fraction: number }
  | { kind: "results"; chapter: string; hits: { cfi: string; excerpt: SearchExcerpt }[] }
  | { kind: "done" };

export interface EpubController {
  toc: TocItem[];
  next(): Promise<void>;
  prev(): Promise<void>;
  goTo(target: string): Promise<void>;
  goToFraction(fraction: number): Promise<void>;
  setStyles(css: string): void;
  /** Searches the whole book; stop iterating to cancel. Matches are highlighted in the text. */
  search(query: string): AsyncGenerator<SearchEvent>;
  clearSearch(): void;
  /** Single-point CFI at the start of the visible page. */
  startOf(location: ReaderLocation): string;
  /** Whether a point CFI falls within the visible page. */
  isVisible(pointCfi: string, location: ReaderLocation): boolean;
  destroy(): void;
}

interface FoliateView extends HTMLElement {
  open(book: FoliateBook): Promise<void>;
  init(opts: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>;
  goToTextStart(): Promise<unknown>;
  lastLocation: unknown;
  next(): Promise<void>;
  prev(): Promise<void>;
  goTo(target: string): Promise<unknown>;
  goToFraction(fraction: number): Promise<void>;
  search(opts: { query: string }): AsyncGenerator<unknown>;
  clearSearch(): void;
  close(): void;
  renderer: HTMLElement & { setStyles(css: string): void };
}

export interface OpenOptions {
  lastCfi: string | null;
  styles: string;
  onRelocate: (loc: ReaderLocation) => void;
  /** Called when a saved position couldn't be used and the book opened at the start instead. */
  onRecovered?: () => void;
  /**
   * Extra sanitiser that runs BEFORE the standard one (used for imported books: DOMPurify
   * allow-list). The standard deny-list sanitiser and the page CSP always run afterwards.
   */
  preSanitize?: (markup: string, type: string) => string;
}

/** Catalogue path (unchanged behaviour): build the book from a verified file with foliate, then render. */
export async function openEpub(container: HTMLElement, file: Blob, opts: OpenOptions): Promise<EpubController> {
  const { makeBook } = await import("foliate-js/view.js"); // also registers <foliate-view>
  const book = await makeBook(new File([file], "book.epub", { type: "application/epub+zip" }));
  return openEpubBook(container, book, opts);
}

/** Renders an already-built book (catalogue via openEpub; imports via a worker-extracted loader). */
export async function openEpubBook(container: HTMLElement, book: FoliateBook, opts: OpenOptions): Promise<EpubController> {
  await import("foliate-js/view.js"); // registers <foliate-view>
  const CFI = await import("foliate-js/epubcfi.js");

  // Clean every (X)HTML/SVG page before it becomes a blob URL inside the reader frame.
  const clean = (markup: string, type: string) =>
    sanitizeBookMarkup(opts.preSanitize ? opts.preSanitize(markup, type) : markup, type, window.location.origin);
  book.transformTarget?.addEventListener("data", (event) => {
    const detail = (event as CustomEvent<{ data: unknown; type: string }>).detail;
    if (!isMarkupType(detail.type)) return;
    detail.data = Promise.resolve(detail.data).then(async (d) => {
      if (typeof d === "string") return clean(d, detail.type);
      if (d instanceof Blob) return clean(await d.text(), detail.type);
      return d;
    });
  });

  const view = document.createElement("foliate-view") as FoliateView;
  view.style.display = "block";
  view.style.width = "100%";
  view.style.height = "100%";
  container.append(view);

  view.addEventListener("relocate", (e) => {
    const d = (e as CustomEvent).detail as {
      cfi: string;
      fraction: number;
      tocItem?: { label?: string; href?: string };
      range?: Range;
    };
    let text = "";
    try {
      text = d.range?.toString().replace(/\s+/g, " ").trim().slice(0, 300) ?? "";
    } catch {
      // range can be detached mid-turn; the label is optional
    }
    opts.onRelocate({
      cfi: d.cfi,
      fraction: typeof d.fraction === "number" ? d.fraction : 0,
      chapter: d.tocItem?.label?.trim() || null,
      chapterHref: d.tocItem?.href ?? null,
      text,
    });
  });

  // External links: only http(s), opened without giving the new tab access to this page.
  view.addEventListener("external-link", (e) => {
    e.preventDefault();
    const href = String((e as CustomEvent<{ href: string }>).detail.href);
    if (/^https?:\/\//i.test(href)) window.open(href, "_blank", "noopener,noreferrer");
  });

  // foliate ignores a jump (goTo) made while a page turn is still animating, so a bookmark,
  // contents or search jump right after turning pages would be lost. Every page turn goes
  // through `turns`, and jumps wait for the turns in flight first.
  let turning: Promise<unknown> = Promise.resolve();
  const track = (p: Promise<void>) => {
    turning = Promise.allSettled([turning, p]);
    return p;
  };
  const turns = { next: () => track(view.next()), prev: () => track(view.prev()) };

  // Inside each page frame: arrow keys and tap zones (left third back, right third forward).
  view.addEventListener("load", (e) => {
    const doc = (e as CustomEvent<{ doc: Document }>).detail.doc;
    doc.addEventListener("keydown", (ev) => turnOnKey(ev, turns));
    doc.addEventListener("click", (ev) => {
      if (ev.defaultPrevented || (ev.target as Element | null)?.closest?.("a")) return;
      if (doc.getSelection()?.toString()) return; // the reader is selecting text
      const frame = doc.defaultView?.frameElement?.getBoundingClientRect();
      const box = container.getBoundingClientRect();
      const x = (frame?.left ?? 0) + ev.clientX - box.left;
      if (x < box.width / 3) void turns.prev();
      else if (x > (box.width * 2) / 3) void turns.next();
    });
  });

  await view.open(book);
  view.renderer.setAttribute("max-inline-size", "40em");
  view.renderer.setAttribute("gap", "6%");
  view.renderer.setAttribute("max-column-count", "2");
  view.renderer.setStyles(opts.styles);
  await view.init({ lastLocation: opts.lastCfi, showTextStart: !opts.lastCfi });
  // A saved position that doesn't exist in this file (new edition, corrupted or mismatched
  // progress) makes foliate render nothing without an error. Fall back to the start of the text.
  if (!view.lastLocation && opts.lastCfi) {
    await view.goToTextStart();
    opts.onRecovered?.();
  }

  return {
    toc: mapToc(book.toc ?? []),
    next: turns.next,
    prev: turns.prev,
    goTo: async (target) => {
      await turning;
      await view.goTo(target);
    },
    goToFraction: async (f) => {
      await turning;
      await view.goToFraction(Math.min(1, Math.max(0, f)));
    },
    setStyles: (css) => view.renderer.setStyles(css),
    search: async function* (query) {
      const iter = view.search({ query });
      try {
        for await (const r of iter) {
          if (r === "done") {
            yield { kind: "done" };
            return;
          }
          const item = r as { progress?: number; label?: string; subitems?: { cfi: string; excerpt: SearchExcerpt }[] };
          if (item.subitems?.length) {
            yield { kind: "results", chapter: (item.label ?? "").trim(), hits: item.subitems };
          } else if (typeof item.progress === "number") {
            yield { kind: "progress", fraction: item.progress };
          }
        }
      } finally {
        await iter.return?.(undefined); // stops scanning when the caller cancels
      }
    },
    clearSearch: () => view.clearSearch(),
    startOf: (loc) => CFI.collapse(loc.cfi),
    isVisible: (point, loc) => {
      try {
        return CFI.compare(point, CFI.collapse(loc.cfi)) >= 0 && CFI.compare(point, CFI.collapse(loc.cfi, true)) <= 0;
      } catch {
        return false;
      }
    },
    destroy: () => {
      view.close();
      view.remove();
      book.destroy?.(); // releases the blob URLs holding the book's pages
    },
  };
}

export function turnOnKey(ev: KeyboardEvent, view: { next(): Promise<void>; prev(): Promise<void> }) {
  if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.key === "ArrowRight" || ev.key === "PageDown") {
    ev.preventDefault();
    void view.next();
  } else if (ev.key === "ArrowLeft" || ev.key === "PageUp") {
    ev.preventDefault();
    void view.prev();
  }
}

function mapToc(items: FoliateTocItem[]): TocItem[] {
  return items.map((i) => ({ label: (i.label ?? "").trim() || "Untitled", href: i.href, children: mapToc(i.subitems ?? []) }));
}
