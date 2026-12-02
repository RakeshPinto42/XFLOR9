"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AppId } from "@/features/desktop/apps";
import { musicLibrary, musicRequest } from "@/features/music/musicStores";
import { playStation, stationPlayability } from "@/features/radio/playback";
import { favourites as radioFavourites, presetsStore, radioRequest, recents as radioRecents } from "@/features/radio/radioStores";
import type { Station } from "@/features/radio/types";
import { readingRequest } from "@/features/reading/readingRequest";
import { tvRequest } from "@/features/tv/tvStores";
import { favouriteVideos, videoHistory, videoRequest } from "@/features/video/videoStores";
import { videoKey, type SavedVideo } from "@/features/video/youtubeLink";
import { useLocalStore } from "@/lib/storage/store";
import { HubIcon, type HubIconName } from "./icons";
import { MIN_QUERY, normalise, search, type SearchItem, type SearchKind } from "./search";

/**
 * Find anything: one box over the catalogues and this browser's own stations, videos and
 * playlists. Choosing a result does what its card would do (play the song, start the programme,
 * open the book). Two hand-offs search further: radio stations, and YouTube.
 */

const ICON: Record<SearchKind, HubIconName> = {
  section: "home",
  song: "music",
  tape: "music",
  playlist: "music",
  programme: "tv",
  channel: "tv",
  station: "radio",
  video: "video",
  book: "reading",
  game: "games",
};

export function SearchDialog({ open, onClose, items, onOpen }: { open: boolean; onClose: () => void; items: SearchItem[]; onOpen: (id: AppId) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      input.current?.select();
    } else if (!open && d.open) d.close();
  }, [open]);

  // This browser's own things, described like catalogue items; the originals are kept for playing.
  const favs = useLocalStore(radioFavourites);
  const recent = useLocalStore(radioRecents);
  const presets = useLocalStore(presetsStore);
  const watched = useLocalStore(videoHistory);
  const savedVideos = useLocalStore(favouriteVideos);
  const library = useLocalStore(musicLibrary);
  const mine = useMemo(() => {
    const stations = new Map<string, Station>();
    for (const s of [...presets.filter((p): p is Station => !!p), ...favs, ...recent.map((r) => r.station)]) if (!stations.has(s.id)) stations.set(s.id, s);
    const videos = new Map<string, SavedVideo>();
    for (const v of [...savedVideos, ...watched]) if (!videos.has(videoKey(v.source))) videos.set(videoKey(v.source), v);
    const list: SearchItem[] = [
      ...[...stations.values()].map((s) => ({ kind: "station" as const, id: s.id, title: s.name, detail: [s.country, ...s.languages].filter(Boolean).join(", "), also: s.tags.join(" ") })),
      ...[...videos.entries()].map(([key, v]) => ({ kind: "video" as const, id: key, title: v.title, detail: v.by })),
      ...library.playlists.map((p) => ({ kind: "playlist" as const, id: p.id, title: p.name, detail: `${p.items.length} ${p.items.length === 1 ? "song" : "songs"}` })),
    ];
    return { list, stations, videos };
  }, [favs, recent, presets, watched, savedVideos, library]);

  const groups = useMemo(() => search([...items, ...mine.list], query), [items, mine, query]);
  const typed = normalise(query).length >= MIN_QUERY;
  const found = groups.reduce((n, g) => n + g.items.length, 0);

  const go = (item: SearchItem) => {
    onClose();
    switch (item.kind) {
      case "section":
      case "game":
        return onOpen(item.id as AppId);
      case "song":
      case "tape":
      case "playlist":
        musicRequest.send({ kind: item.kind, id: item.id });
        return onOpen("music");
      case "programme":
      case "channel":
        tvRequest.send({ kind: item.kind, id: item.id });
        return onOpen("tv");
      case "book":
        readingRequest.send(item.id);
        return onOpen("reading");
      case "station": {
        const s = mine.stations.get(item.id);
        if (s && ["playable", "unverified"].includes(stationPlayability(s))) return playStation(s);
        radioRequest.send(item.title);
        return onOpen("radio");
      }
      case "video": {
        const v = mine.videos.get(item.id);
        if (v) videoRequest.send({ kind: "play", video: v });
        return onOpen("video");
      }
    }
  };
  const handOff = (where: "radio" | "video") => {
    const q = query.trim();
    onClose();
    if (where === "radio") radioRequest.send(q);
    else videoRequest.send({ kind: "search", q });
    onOpen(where);
  };

  // Escape always closes (a search box with text would otherwise only clear itself first).
  // Up and Down move between the box and the results.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      return onClose();
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = [input.current, ...dialog.current!.querySelectorAll<HTMLElement>("[data-result]")].filter(Boolean) as HTMLElement[];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = all[Math.min(all.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)))];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  return (
    <dialog ref={dialog} className="find" aria-label="Search XPLOR9" onClose={onClose} onKeyDown={onKeyDown} onClick={(e) => e.target === dialog.current && onClose()}>
      <form
        role="search"
        className="find-bar"
        onSubmit={(e) => {
          e.preventDefault();
          dialog.current?.querySelector<HTMLElement>("[data-result]")?.click();
        }}
      >
        <HubIcon name="search" size={22} />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search songs, stations, programmes, books and more"
          placeholder="Songs, stations, programmes, books…"
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
        />
        <button type="button" className="find-close" onClick={onClose}>
          Close
        </button>
      </form>

      <div className="find-body">
        <p className="find-status" role="status">
          {!typed ? "Type at least two letters." : found ? `${found} ${found === 1 ? "match" : "matches"} here.` : `Nothing here matches “${query.trim()}”.`}
        </p>
        {groups.map((g) => (
          <section key={g.kind} className="find-group" aria-label={g.label}>
            <h3>{g.label}</h3>
            <ul>
              {g.items.map((item) => (
                <li key={`${item.kind}:${item.id}`}>
                  <button type="button" className="find-result" data-result onClick={() => go(item)}>
                    <HubIcon name={ICON[item.kind]} size={20} />
                    <span className="find-title">{item.title}</span>
                    {item.detail && <span className="find-detail">{item.detail}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {typed && (
          <section className="find-group" aria-label="Search further">
            <h3>Search further</h3>
            <ul>
              <li>
                <button type="button" className="find-result" data-result onClick={() => handOff("radio")}>
                  <HubIcon name="radio" size={20} />
                  <span className="find-title">Search radio stations for “{query.trim()}”</span>
                  <span className="find-detail">Live stations from the radio directory</span>
                </button>
              </li>
              <li>
                <button type="button" className="find-result" data-result onClick={() => handOff("video")}>
                  <HubIcon name="video" size={20} />
                  <span className="find-title">Search YouTube for “{query.trim()}”</span>
                  <span className="find-detail">Opens in Video</span>
                </button>
              </li>
            </ul>
          </section>
        )}
      </div>
    </dialog>
  );
}
