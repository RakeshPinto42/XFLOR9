"use client";

import { strFromU8 } from "fflate";
import { useEffect, useRef, useState } from "react";
import { openEpubBook, type EpubController, type SearchEvent } from "@/features/reading/reader/epubEngine";
import { THEMES, bookStylesheet } from "@/features/reading/reader/settings";
import { EPUB_LIMITS, ImportError, type ImportErrorCode } from "../limits";
import { mainOriginFor } from "../origins";
import { PROTOCOL, SEARCH_LIMITS, isFrom, isPosition, parseHostMessage, pdfPageOf, pdfPosition, type HostToReader, type ReaderToHost, type SearchHit } from "../protocol";
import { tidy } from "./findInText";
import type { PdfController } from "./pdfEngine";
import { purifyBookMarkup } from "./purify";

/**
 * The isolated reader. Runs ONLY on the reader origin, inside a frame owned by the main origin.
 * It holds no user data and never touches storage; it receives a file, renders it, and reports
 * the reading position back. Even if a hostile book escaped every layer here, it would be on an
 * origin with nothing to steal.
 */
export function IsolatedReader() {
  const surface = useRef<HTMLDivElement>(null);
  // Browser-only component (loaded with ssr:false), so window is available on first render.
  const [state, setState] = useState<"waiting" | "refused" | "opening" | "ready" | "error">(() =>
    !mainOriginFor(window.location) || window.parent === window ? "refused" : "waiting",
  );

  const [background, setBackground] = useState(THEMES.light.bg);

  // This page shares the site's layout (header, mini-player), which sits hidden behind the reader.
  // Make it inert so keyboard and screen-reader users inside the frame only meet the book.
  useEffect(() => {
    const root = surface.current?.parentElement;
    if (!root) return;
    const hidden: HTMLElement[] = [];
    for (const el of Array.from(document.body.children)) {
      if (el instanceof HTMLElement && !el.contains(root) && el.tagName !== "SCRIPT") {
        el.inert = true;
        hidden.push(el);
      }
    }
    // The reader lives inside the page's <main>; hide its siblings too.
    let node: HTMLElement | null = root;
    while (node && node.parentElement && node.parentElement !== document.body) {
      for (const sib of Array.from(node.parentElement.children)) {
        if (sib !== node && sib instanceof HTMLElement && sib.tagName !== "SCRIPT") {
          sib.inert = true;
          hidden.push(sib);
        }
      }
      node = node.parentElement;
    }
    return () => hidden.forEach((el) => (el.inert = false));
  }, []);

  useEffect(() => {
    const main = mainOriginFor(window.location);
    if (!main || window.parent === window) return; // refused: never listen, never announce
    let controller: EpubController | null = null;
    let pdf: PdfController | null = null;
    let worker: Worker | null = null;
    const send = (msg: ReaderToHost) => window.parent.postMessage(msg, main);

    // In-book search (P7): one at a time; a new search or a stop ends the running one.
    let searching: { id: string; it: AsyncGenerator<SearchEvent> } | null = null;
    let lastSearchId: string | null = null; // a stop for it also clears its highlights
    const stopSearch = () => {
      const s = searching;
      searching = null;
      void s?.it.return(undefined);
    };
    /** A match as it may cross to XPLOR9: a valid position and short, tidy plain text, or nothing. */
    const toHit = (h: { cfi: string; excerpt: { pre: string; match: string; post: string } }): SearchHit | null => {
      const match = tidy(h.excerpt.match).slice(0, SEARCH_LIMITS.maxMatch);
      if (!isPosition(h.cfi) || !match) return null;
      return { position: h.cfi, pre: tidy(h.excerpt.pre).slice(-SEARCH_LIMITS.maxContext), match, post: tidy(h.excerpt.post).slice(0, SEARCH_LIMITS.maxContext) };
    };
    async function runSearch(msg: Extract<HostToReader, { type: "search" }>) {
      stopSearch();
      lastSearchId = msg.searchId;
      const engine = controller ?? pdf;
      const base = { protocol: PROTOCOL, requestId: msg.requestId, searchId: msg.searchId } as const;
      if (!engine) return send({ ...base, type: "search-done" });
      const mine = { id: msg.searchId, it: engine.search(msg.query.trim()) };
      searching = mine;
      let total = 0;
      let lastProgress = 0;
      try {
        for await (const ev of mine.it) {
          if (searching !== mine) return;
          if (ev.kind === "progress") {
            if (Date.now() - lastProgress < 150 && ev.fraction < 1) continue; // a few updates a second is plenty
            lastProgress = Date.now();
            send({ ...base, type: "search-progress", fraction: Math.min(1, Math.max(0, ev.fraction)) });
          } else if (ev.kind === "results") {
            const hits = ev.hits.map(toHit).filter((h): h is SearchHit => h !== null).slice(0, SEARCH_LIMITS.maxHits - total);
            total += hits.length;
            const chapter = tidy(ev.chapter || "Untitled section").slice(0, 200);
            for (let i = 0; i < hits.length; i += SEARCH_LIMITS.hitsPerMessage) send({ ...base, type: "search-results", chapter, hits: hits.slice(i, i + SEARCH_LIMITS.hitsPerMessage) });
            if (total >= SEARCH_LIMITS.maxHits) break;
          } else if (ev.kind === "done") break;
        }
      } catch {
        /* part of the book couldn't be searched: report what was found */
      }
      if (searching === mine) {
        searching = null;
        send({ ...base, type: "search-done" });
      }
    }

    async function openPdfFile(msg: Extract<HostToReader, { type: "open" }>) {
      const { openPdf } = await import("./pdfEngine");
      if (!surface.current) return;
      surface.current.replaceChildren();
      const opened = await failSafe(
        openPdf(surface.current, msg.bytes, {
          page: pdfPageOf(msg.position),
          settings: msg.settings,
          onRelocate: (page, pages) =>
            send({ protocol: PROTOCOL, type: "relocated", requestId: msg.requestId, fraction: pages > 1 ? (page - 1) / (pages - 1) : 1, position: pdfPosition(page), chapter: `Page ${page} of ${pages}` }),
        }),
      );
      pdf = opened.controller;
      send({ protocol: PROTOCOL, type: "opened", requestId: msg.requestId, title: opened.title ?? msg.name.replace(/\.pdf$/i, "").slice(0, 200), sections: opened.pages });
    }

    async function open(msg: Extract<HostToReader, { type: "open" }>) {
      stopSearch();
      controller?.destroy();
      controller = null;
      pdf?.destroy();
      pdf = null;
      setState("opening");
      setBackground(THEMES[msg.settings.theme].bg);
      try {
        if (msg.format === "pdf") {
          await openPdfFile(msg);
          setState("ready");
          return;
        }
        const files = await extractInWorker(msg.bytes, (w) => (worker = w));
        const book = await buildBook(files);
        if (!surface.current) return;
        surface.current.replaceChildren();
        controller = await failSafe(
          openEpubBook(surface.current, book, {
            lastCfi: msg.position,
            styles: bookStylesheet(msg.settings, window.location.origin),
            preSanitize: purifyBookMarkup,
            onRelocate: (loc) =>
              send({ protocol: PROTOCOL, type: "relocated", requestId: msg.requestId, fraction: loc.fraction, position: loc.cfi, chapter: loc.chapter?.slice(0, 200) ?? null }),
          }),
        );
        send({ protocol: PROTOCOL, type: "opened", requestId: msg.requestId, title: titleOf(book), sections: Math.min(book.sections.length, EPUB_LIMITS.maxEntries) });
        setState("ready");
      } catch (err) {
        const code: ImportErrorCode = err instanceof ImportError ? err.code : "parse-failed";
        send({ protocol: PROTOCOL, type: "error", requestId: msg.requestId, code });
        setState("error");
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (!isFrom(event, main, window.parent)) return; // exact origin AND the parent window only
      const msg = parseHostMessage(event.data);
      if (!msg) return;
      if (msg.type === "open") void open(msg);
      else if (msg.type === "nav") void (msg.action === "next" ? (controller ?? pdf)?.next() : (controller ?? pdf)?.prev());
      else if (msg.type === "settings") {
        setBackground(THEMES[msg.settings.theme].bg);
        controller?.setStyles(bookStylesheet(msg.settings, window.location.origin));
        void pdf?.setSettings(msg.settings);
      } else if (msg.type === "goto") {
        const page = pdfPageOf(msg.position);
        if (page !== null) void pdf?.goTo(page);
        else void controller?.goTo(msg.position);
      } else if (msg.type === "search") void runSearch(msg);
      else if (msg.type === "search-stop" && msg.searchId === lastSearchId) {
        if (searching?.id === msg.searchId) stopSearch();
        controller?.clearSearch();
      }
    };
    window.addEventListener("message", onMessage);
    send({ protocol: PROTOCOL, type: "ready" });
    return () => {
      window.removeEventListener("message", onMessage);
      stopSearch();
      (worker as Worker | null)?.terminate();
      controller?.destroy();
      pdf?.destroy();
    };
  }, []);

  if (state === "refused")
    return (
      <p role="alert" className="fixed inset-0 z-50 grid place-items-center bg-panel p-6 text-center font-semibold">
        This reader only opens inside XPLOR9.
      </p>
    );
  return (
    <div className="fixed inset-0 z-50" style={{ background }} data-state={state}>
      <div ref={surface} className="absolute inset-0" aria-label="Imported book" role="region" />
    </div>
  );
}

/** Runs validation + extraction in a Web Worker; the worker is killed if it takes too long. */
function extractInWorker(bytes: ArrayBuffer, track: (w: Worker) => void): Promise<Map<string, Uint8Array>> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./zip.worker.ts", import.meta.url), { type: "module" });
    track(worker);
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new ImportError("timeout"));
    }, EPUB_LIMITS.workerTimeoutMs);
    worker.onmessage = (e: MessageEvent) => {
      clearTimeout(timer);
      worker.terminate();
      const d = e.data as { ok: boolean; entries?: [string, Uint8Array][]; code?: ImportErrorCode };
      if (d.ok && Array.isArray(d.entries)) resolve(new Map(d.entries));
      else reject(new ImportError(d.code ?? "parse-failed"));
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      reject(new ImportError("parse-failed"));
    };
    worker.postMessage({ type: "extract", bytes }, [bytes]);
  });
}

/** After an uncaught error, how long the open may still take before it counts as failed. */
const ERROR_GRACE_MS = 3_000;

/**
 * Some malformed books make the rendering library throw outside the promise chain (e.g. an SVG
 * page with no body) and the open would never settle. But the library also throws transient
 * errors it recovers from (a page laid out before its body exists, seen under load), so an
 * uncaught error only starts a short grace period: the open fails if it hasn't finished by then.
 * No result within the overall time limit also counts as "couldn't be read".
 */
function failSafe<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let grace: ReturnType<typeof setTimeout> | undefined;
    const fail = () => {
      cleanup();
      reject(new ImportError("parse-failed"));
    };
    const onUncaught = () => {
      grace ??= setTimeout(fail, ERROR_GRACE_MS);
    };
    const timer = setTimeout(fail, EPUB_LIMITS.workerTimeoutMs);
    const cleanup = () => {
      clearTimeout(timer);
      clearTimeout(grace);
      window.removeEventListener("error", onUncaught);
      window.removeEventListener("unhandledrejection", onUncaught);
    };
    window.addEventListener("error", onUncaught);
    window.addEventListener("unhandledrejection", onUncaught);
    work.then(
      (v) => {
        cleanup();
        resolve(v);
      },
      () => fail(),
    );
  });
}

/** Builds a foliate book from already-extracted files: no decompression on this thread. */
async function buildBook(files: Map<string, Uint8Array>) {
  const { EPUB } = await import("foliate-js/epub.js");
  try {
    return await new EPUB({
      loadText: (name) => (files.has(name) ? strFromU8(files.get(name)!) : null),
      loadBlob: (name, type) => (files.has(name) ? new Blob([files.get(name)! as BlobPart], { type: type ?? "" }) : null),
      getSize: (name) => files.get(name)?.byteLength ?? 0,
    }).init();
  } catch {
    throw new ImportError("parse-failed");
  }
}

function titleOf(book: { metadata?: { title?: unknown } }): string {
  const t = book.metadata?.title;
  const text = typeof t === "string" ? t : t && typeof t === "object" ? String(Object.values(t)[0] ?? "") : "";
  return text.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200) || "Untitled";
}
