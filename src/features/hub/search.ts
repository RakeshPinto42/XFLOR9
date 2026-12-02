/**
 * Find anything: matching and ranking for the hub's search. Plain functions, no React, so they are
 * tested on their own. Items come from the catalogues (built on the server) and from this
 * browser's own history (stations, videos, playlists), described in one shape.
 */

export type SearchKind = "section" | "song" | "tape" | "programme" | "channel" | "book" | "game" | "station" | "video" | "playlist";

export interface SearchItem {
  kind: SearchKind;
  /** Unique within its kind. */
  id: string;
  title: string;
  /** One line under the title: artist and film, channel, author. */
  detail: string;
  /** Extra words that should find it (artist, film, author, tape name), not shown. */
  also?: string;
}

/** Group order in the results, and each group's heading. */
export const GROUPS: { kind: SearchKind; label: string }[] = [
  { kind: "section", label: "Sections" },
  { kind: "song", label: "Songs" },
  { kind: "tape", label: "Tapes" },
  { kind: "playlist", label: "Your playlists" },
  { kind: "programme", label: "TV programmes" },
  { kind: "channel", label: "TV channels" },
  { kind: "station", label: "Your stations" },
  { kind: "video", label: "Your videos" },
  { kind: "book", label: "Books" },
  { kind: "game", label: "Games" },
];

export const MIN_QUERY = 2;
export const PER_GROUP = 5;

/** Lowercase, accents removed, punctuation as spaces: "Ae Ajnabi!" and "ae ajnabi" match. */
export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * How well an item matches (0 = not at all). Every word typed must appear somewhere; a title
 * that starts with the query beats a word in the title, which beats a match only in the details.
 */
export function score(item: SearchItem, query: string): number {
  const q = normalise(query);
  if (q.length < MIN_QUERY) return 0;
  const title = normalise(item.title);
  const all = `${title} ${normalise(item.detail)} ${normalise(item.also ?? "")}`;
  const words = q.split(" ");
  if (!words.every((w) => all.includes(w))) return 0;
  if (title.startsWith(q)) return 4;
  if (` ${title}`.includes(` ${q}`)) return 3;
  if (words.every((w) => title.includes(w))) return 2;
  return 1;
}

export interface SearchGroup {
  kind: SearchKind;
  label: string;
  items: SearchItem[];
}

/** Matching items, grouped in GROUPS order, best first within a group, at most PER_GROUP each. */
export function search(items: readonly SearchItem[], query: string): SearchGroup[] {
  const scored = items.map((item) => ({ item, s: score(item, query) })).filter((x) => x.s > 0);
  return GROUPS.map(({ kind, label }) => ({
    kind,
    label,
    items: scored
      .filter((x) => x.item.kind === kind)
      .sort((a, b) => b.s - a.s || a.item.title.localeCompare(b.item.title))
      .slice(0, PER_GROUP)
      .map((x) => x.item),
  })).filter((g) => g.items.length > 0);
}
