"use client";

import { useEffect, useState } from "react";
import type { AppId } from "@/features/desktop/apps";
import { musicRecents, musicRequest } from "@/features/music/musicStores";
import { playStation, stationPlayability } from "@/features/radio/playback";
import { recents as radioRecents } from "@/features/radio/radioStores";
import { readingRequest } from "@/features/reading/readingRequest";
import { inProgress, listProgress } from "@/features/reading/storage/readingDb";
import { clockTime } from "@/features/media/resume";
import { tvRecents, tvRequest, tvResume } from "@/features/tv/tvStores";
import { videoRequest, videoResume } from "@/features/video/videoStores";
import { useLocalStore } from "@/lib/storage/store";
import { CardArt, type CardKind } from "./CardArt";
import type { HomeData } from "./HomeView";

/**
 * "Pick up where you left off": the last station, song, programme and unfinished book from this
 * browser's own history, each one click from playing again. Nothing is shown on a first visit.
 */

interface Item {
  key: string;
  kind: CardKind;
  title: string;
  detail: string;
  /** The button's full name, e.g. "Play Hindi Gold Radio". */
  label: string;
  colours?: { shell: string; label: string };
  go: () => void;
}

const CATALOGUE_KEY = /^cat:([a-z0-9-]{1,120})$/;

export function ContinueRow({ names, onOpen }: { names: HomeData["names"]; onOpen: (id: AppId) => void }) {
  const lastStation = useLocalStore(radioRecents)[0]?.station;
  const lastSong = useLocalStore(musicRecents).find((id) => names.songs[id]);
  const lastProgramme = useLocalStore(tvRecents).find((id) => names.programmes[id]);
  const tvPoints = useLocalStore(tvResume);
  const lastVideo = useLocalStore(videoResume)[0];
  const [book, setBook] = useState<{ id: string; percent: number } | null>(null);

  // Reading progress lives in the browser's database; if it can't be read, the book just isn't offered.
  useEffect(() => {
    let alive = true;
    listProgress()
      .then((records) => {
        if (!alive) return;
        const latest = inProgress(records)
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .map((r) => ({ id: CATALOGUE_KEY.exec(r.bookKey)?.[1], fraction: r.fraction }))
          .find((r) => r.id && names.books[r.id]);
        setBook(latest?.id ? { id: latest.id, percent: Math.round(latest.fraction * 100) } : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [names]);

  const items: Item[] = [];
  if (lastStation) {
    const playable = ["playable", "unverified"].includes(stationPlayability(lastStation));
    items.push({
      key: `station:${lastStation.id}`,
      kind: "station",
      title: lastStation.name,
      detail: playable ? "Radio, live" : "Radio: can't play here",
      label: playable ? `Play ${lastStation.name}` : `Open Radio: ${lastStation.name} can't play in this browser`,
      go: () => (playable ? playStation(lastStation) : onOpen("radio")),
    });
  }
  if (lastSong) {
    const song = names.songs[lastSong];
    items.push({
      key: `song:${lastSong}`,
      kind: "tape",
      title: song.title,
      detail: `From ${song.tape}`,
      label: `Play ${song.title}`,
      colours: song.colours,
      go: () => {
        musicRequest.send({ kind: "song", id: lastSong });
        onOpen("music");
      },
    });
  }
  if (lastProgramme) {
    const p = names.programmes[lastProgramme];
    const stopped = tvPoints.find((x) => x.ref === lastProgramme);
    items.push({
      key: `programme:${lastProgramme}`,
      kind: "channel",
      title: p.title,
      detail: stopped ? `On ${p.channel}, from ${clockTime(stopped.at)}` : `On ${p.channel}`,
      label: `Watch ${p.title}`,
      go: () => {
        tvRequest.send({ kind: "programme", id: lastProgramme });
        onOpen("tv");
      },
    });
  }
  if (lastVideo) {
    const [kind, id] = lastVideo.key.split(":");
    const source = kind === "yt" ? ({ provider: "youtube", videoId: id } as const) : ({ provider: "youtube-playlist", playlistId: id } as const);
    items.push({
      key: `video:${lastVideo.key}`,
      kind: "video",
      title: lastVideo.title,
      detail: `Video, from ${clockTime(lastVideo.at)}`,
      label: `Continue watching ${lastVideo.title}`,
      go: () => {
        videoRequest.send({ kind: "play", video: { key: lastVideo.ref, title: lastVideo.title, by: lastVideo.by, source } });
        onOpen("video");
      },
    });
  }
  if (book) {
    const b = names.books[book.id];
    items.push({
      key: `book:${book.id}`,
      kind: "book",
      title: b.title,
      detail: `${book.percent}% read`,
      label: `Continue reading ${b.title}`,
      go: () => {
        readingRequest.send(book.id);
        onOpen("reading");
      },
    });
  }
  if (!items.length) return null;

  return (
    <section className="picks continue" aria-labelledby="continue-title">
      <div className="picks-head">
        <h2 id="continue-title">Pick up where you left off</h2>
      </div>
      <ul className="continue-list">
        {items.map((it) => (
          <li key={it.key}>
            <button type="button" className="pick" aria-label={it.label} onClick={it.go}>
              <CardArt kind={it.kind} colours={it.colours} />
              <span className="pick-title">{it.title}</span>
              <span className="pick-detail">{it.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
