"use client";

import { getPlaybackEngine, usePlayback } from "@/lib/playback/browser";
import { chooseNowPlaying, useMediaSessions, type MediaSession } from "@/lib/playback/mediaFocus";
import { isAppId, type AppId } from "@/features/desktop/apps";
import { music } from "@/features/music/musicPlayer";

/**
 * One description of "what's playing" for the hub, whichever player has it: the shared audio
 * player (radio stations, Music's records) or a section's own embedded player (TV, Video, Music's
 * videos). Same choice of player as before (chooseNowPlaying); the hub only renders it.
 */
export interface NowPlaying {
  /** The section that holds the player ("Show player"). */
  app: AppId;
  kind: "radio" | "music" | "tv" | "video";
  title: string;
  subtitle?: string;
  /** Plain status: "Live", "Paused", "Connecting…", or what went wrong. */
  status: string;
  playing: boolean;
  /** True when the player can't be controlled until it finishes loading. */
  busy: boolean;
  problem: boolean;
  /** Absent when the player can only be stopped from outside (the Internet Archive's). */
  toggle?: () => void;
  stop: () => void;
  /** The shared volume applies (radio, records); embedded players keep their own volume. */
  sharedVolume: boolean;
  /** Previous/next song: only for Music's playlist. */
  skip?: { prev: () => void; next: () => void };
}

const SESSION_STATUS: Record<MediaSession["status"], string> = { loading: "Loading…", playing: "Playing", paused: "Paused", stopped: "Finished", problem: "Can't play" };
const ACTIVE = new Set(["loading", "playing", "buffering"]);
const musicSkip = { prev: () => music.prev(), next: () => music.next() };

export function useNowPlaying(): NowPlaying | null {
  const state = usePlayback();
  const { sessions, lastClaim } = useMediaSessions();
  const shown = chooseNowPlaying(sessions, lastClaim, !!state.source);
  if (!shown) return null;

  if (shown !== "audio") {
    const s = sessions.get(shown)!;
    const app: AppId = isAppId(s.app) ? s.app : "video";
    return {
      app,
      kind: app === "music" ? "music" : app === "tv" ? "tv" : "video",
      title: s.title,
      subtitle: s.subtitle,
      status: s.status === "problem" ? (s.detail ?? SESSION_STATUS.problem) : SESSION_STATUS[s.status],
      playing: s.status === "playing",
      busy: s.status === "loading",
      problem: s.status === "problem",
      toggle: s.toggle,
      stop: s.stop,
      sharedVolume: false,
      skip: app === "music" ? musicSkip : undefined,
    };
  }

  const source = state.source!;
  const engine = getPlaybackEngine();
  const status =
    state.status === "error"
      ? (state.error?.message ?? "Couldn't play")
      : state.status === "loading"
        ? state.reconnecting
          ? `Reconnecting (attempt ${state.reconnecting} of 3)…`
          : "Connecting…"
        : state.status === "buffering"
          ? "Buffering…"
          : state.status === "playing"
            ? source.live
              ? "Live"
              : "Playing"
            : state.status === "paused"
              ? "Paused"
              : "Stopped";
  return {
    app: source.kind === "music" ? "music" : "radio",
    kind: source.kind,
    title: source.title,
    subtitle: source.subtitle,
    status,
    playing: ACTIVE.has(state.status),
    busy: false,
    problem: state.status === "error",
    toggle: () => (state.status === "error" ? engine.play() : engine.toggle()),
    stop: () => engine.stop(),
    sharedVolume: true,
    skip: source.kind === "music" ? musicSkip : undefined,
  };
}
