"use client";

import { addRecentId, MAX_FAVOURITES, MAX_RECENTS, parseIdList, toggleId } from "@/features/media/library";
import { STORAGE_KEYS } from "@/lib/storage/local";
import { createLocalStore } from "@/lib/storage/store";
import { createResumeStore } from "@/features/media/resumeStore";
import { createRequest } from "@/lib/request";

/** TV's remembered data (programme ids). All of it stays in this browser. */
export const tvFavourites = createLocalStore<string[]>(STORAGE_KEYS.tvFavourites, [], (raw) => parseIdList(raw, MAX_FAVOURITES));
export const tvRecents = createLocalStore<string[]>(STORAGE_KEYS.tvRecents, [], (raw) => parseIdList(raw, MAX_RECENTS));

export const toggleTvFavourite = (id: string) => tvFavourites.set((list) => toggleId(list, id));
export const recordTvWatch = (id: string) => tvRecents.set((list) => addRecentId(list, id));

/** From elsewhere on the site (the home page): watch a channel from its first programme, or one programme. */
export type TvAsk = { kind: "channel"; id: string } | { kind: "programme"; id: string };
export const tvRequest = createRequest<TvAsk>();

/** Where each long programme was stopped (pick up where you left off). */
export const tvResume = createResumeStore(STORAGE_KEYS.tvResume);
