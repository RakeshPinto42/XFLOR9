import type { MediaSource } from "./catalogue";

/**
 * Pick up where you left off (P4): where a long programme or video was stopped, per item, so it
 * starts there next time. Plain functions (tested on their own); TV and Video each keep a list.
 *
 * Only YouTube reports its position, so only YouTube items are remembered (the Internet Archive's
 * player says nothing). For a series (a YouTube playlist) the episode is remembered too, so the
 * series carries on from that episode.
 */

export interface ResumePoint {
  /** "yt:<video id>" or "ytlist:<playlist id>". */
  key: string;
  /** What to open again: a TV programme id, or Video's saved-video key. */
  ref: string;
  title: string;
  by: string;
  /** Seconds into the current video (in a series, the current episode). */
  at: number;
  /** Episode in a series, counted from 0; null for a single video. */
  index: number | null;
  /** Length of the current video, seconds. */
  duration: number;
  updatedAt: number;
}

/** Shorter than this, starting again costs nothing: not remembered. */
export const MIN_LENGTH = 5 * 60;
/** Less than this watched is a glance, not a start. */
export const MIN_WATCHED = 30;
/** Within this of the end counts as finished. */
export const END_MARGIN = 60;
/** Resume a little before the exact spot, so the sentence that was cut off is heard again. */
export const REWIND = 3;
export const MAX_POINTS = 30;

export function resumeKey(source: MediaSource): string | null {
  if (source.provider === "youtube") return `yt:${source.videoId}`;
  if (source.provider === "youtube-playlist") return `ytlist:${source.playlistId}`;
  return null;
}

export type Position = Omit<ResumePoint, "updatedAt">;

/** The list after the player reported a position. Returns the same list when nothing changes. */
export function recordPosition(list: readonly ResumePoint[], p: Position, now: number): readonly ResumePoint[] {
  if (!(p.duration >= MIN_LENGTH) || !Number.isFinite(p.at) || p.at < 0) return list;
  const existing = list.find((x) => x.key === p.key);
  const rest = list.filter((x) => x.key !== p.key);
  const finished = p.at >= p.duration - END_MARGIN;
  // A single video watched to the end is done; a series moves on to its next episode by itself.
  if (finished && p.index === null) return existing ? rest : list;
  // A glance at the start changes nothing, unless a series has moved on to another episode.
  if (p.at < MIN_WATCHED && (existing?.index ?? null) === p.index) return list;
  return [{ ...p, updatedAt: now }, ...rest].slice(0, MAX_POINTS);
}

/** Where to start an item, or null to start from the beginning. */
export function resumeFrom(list: readonly ResumePoint[], key: string | null): { at: number; index: number | null } | null {
  const p = key ? list.find((x) => x.key === key) : undefined;
  if (!p) return null;
  return { at: Math.max(0, Math.floor(p.at - REWIND)), index: p.index };
}

/** "12:34" or "1:02:03". */
export function clockTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

const KEY = /^(yt|ytlist):[\w-]{1,64}$/;
const text = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e7 ? v : null);

/** Saved lists may be old or edited by hand: anything malformed is dropped. */
export function parseResume(raw: unknown): ResumePoint[] {
  if (!Array.isArray(raw)) return [];
  const out: ResumePoint[] = [];
  for (const r of raw.slice(0, MAX_POINTS)) {
    if (typeof r !== "object" || r === null) continue;
    const o = r as Record<string, unknown>;
    const key = text(o.key, 80);
    const ref = text(o.ref, 120);
    const title = text(o.title, 300);
    const by = text(o.by, 200) ?? "";
    const at = num(o.at);
    const duration = num(o.duration);
    const updatedAt = typeof o.updatedAt === "number" && Number.isFinite(o.updatedAt) && o.updatedAt >= 0 ? o.updatedAt : null;
    const index = o.index === null ? null : typeof o.index === "number" && Number.isInteger(o.index) && o.index >= 0 && o.index < 10_000 ? o.index : undefined;
    if (!key || !KEY.test(key) || !ref || title === null || at === null || duration === null || updatedAt === null || index === undefined) continue;
    if (out.some((x) => x.key === key)) continue;
    out.push({ key, ref, title, by, at, index, duration, updatedAt });
  }
  return out;
}
