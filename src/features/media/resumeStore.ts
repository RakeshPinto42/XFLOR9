"use client";

import { useCallback, useEffect, useRef } from "react";
import { createLocalStore } from "@/lib/storage/store";
import type { PlayerTime } from "./EmbedPlayer";
import { parseResume, recordPosition, type ResumePoint } from "./resume";

export type ResumeStore = ReturnType<typeof createResumeStore>;

/** One list of positions per section (TV, Video), kept in this browser. */
export function createResumeStore(storageKey: string) {
  return createLocalStore<readonly ResumePoint[]>(storageKey, [], parseResume);
}

/** What is playing, for remembering its position (null when nothing that reports a position plays). */
export interface Playing {
  key: string;
  ref: string;
  title: string;
  by: string;
}

/**
 * Remembers where the playing item is: every few seconds while it plays, and when it changes, the
 * section closes or the page is hidden (so closing the tab keeps the place).
 */
export function useRecordPosition(store: ResumeStore, playing: Playing | null, time: PlayerTime | null) {
  const latest = useRef({ playing, time });
  useEffect(() => {
    latest.current = { playing, time };
  });
  const save = useCallback(() => {
    const { playing: p, time: t } = latest.current;
    if (!p || !t?.duration) return;
    store.set((list) => recordPosition(list, { ...p, at: t.current, index: t.index ?? null, duration: t.duration! }, Date.now()));
  }, [store]);

  const lastSave = useRef(0);
  useEffect(() => {
    if (!playing || !time) return;
    if (Date.now() - lastSave.current < 5000) return;
    lastSave.current = Date.now();
    save();
  }, [playing, time, save]);

  const key = playing?.key ?? null;
  useEffect(() => {
    if (!key) return;
    const onHide = () => document.visibilityState === "hidden" && save();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onHide);
      save(); // the item changed or the section closed: keep where it got to
    };
  }, [key, save]);
}
