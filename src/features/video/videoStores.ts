"use client";

import { createResumeStore } from "@/features/media/resumeStore";
import { createRequest } from "@/lib/request";
import { STORAGE_KEYS } from "@/lib/storage/local";
import { createLocalStore } from "@/lib/storage/store";
import { parseSavedVideos, type SavedVideo } from "./youtubeLink";

/** Video's remembered data. All of it stays in this browser. */
export const videoHistory = createLocalStore<SavedVideo[]>(STORAGE_KEYS.videoHistory, [], parseSavedVideos);
export const favouriteVideos = createLocalStore<SavedVideo[]>(STORAGE_KEYS.videoFavourites, [], parseSavedVideos);

/** From elsewhere on the site (search): search YouTube for this text, or play one saved video. */
export type VideoAsk = { kind: "search"; q: string } | { kind: "play"; video: SavedVideo };
export const videoRequest = createRequest<VideoAsk>();

/** Where each long video was stopped (pick up where you left off). */
export const videoResume = createResumeStore(STORAGE_KEYS.videoResume);
