import { SEARCH_LIMITS } from "../protocol";

/** One match in a page of plain text, with a little context either side. */
export interface TextHit {
  pre: string;
  match: string;
  post: string;
}

/** Context shown either side of a match (well inside SEARCH_LIMITS.maxContext). */
const CONTEXT = 50;
export const MAX_HITS_PER_PAGE = 20;

/** Control characters become spaces and runs of whitespace one space: excerpts are one tidy line. */
export const tidy = (text: string) => text.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ");

/**
 * Case-insensitive matches of `query` in `text`. Matching is done on a lower-cased copy of the
 * same length, so the excerpt keeps the page's own capitals.
 */
export function findInText(text: string, query: string, max = MAX_HITS_PER_PAGE): TextHit[] {
  const page = tidy(text);
  const needle = tidy(query).trim().toLowerCase();
  if (needle.length < SEARCH_LIMITS.minQuery) return [];
  // toLowerCase can change length for a few characters (e.g. "İ"); fall back to exact case then.
  const lower = page.toLowerCase();
  const haystack = lower.length === page.length ? lower : page;
  const target = lower.length === page.length ? needle : tidy(query).trim();
  const hits: TextHit[] = [];
  let from = 0;
  while (hits.length < max) {
    const at = haystack.indexOf(target, from);
    if (at < 0) break;
    const end = at + target.length;
    hits.push({
      pre: (at > CONTEXT ? "…" : "") + page.slice(Math.max(0, at - CONTEXT), at).trimStart(),
      match: page.slice(at, end).slice(0, SEARCH_LIMITS.maxMatch),
      post: page.slice(end, end + CONTEXT).trimEnd() + (end + CONTEXT < page.length ? "…" : ""),
    });
    from = end;
  }
  return hits;
}
