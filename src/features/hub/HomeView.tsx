"use client";

import { useRef } from "react";
import type { AppId } from "@/features/desktop/apps";
import { musicRequest } from "@/features/music/musicStores";
import { tvRequest } from "@/features/tv/tvStores";
import { CardArt } from "./CardArt";
import { ContinueRow } from "./ContinueRow";
import { HeroSet } from "./HeroSet";
import { HubIcon, type HubIconName } from "./icons";
import { NowPlayingPanel } from "./NowPlayingPanel";
import { useNowPlaying } from "./nowPlaying";

/** Facts for the home page, counted from the real catalogues on the server. */
export interface HomeData {
  counts: { tapes: number; songs: number; channels: number; programmes: number; officialChannels: number; books: number };
  picks: Pick[];
  /** Names for "Pick up where you left off", by catalogue id (history only stores ids). */
  names: {
    songs: Record<string, { title: string; tape: string; colours: { shell: string; label: string } }>;
    programmes: Record<string, { title: string; channel: string }>;
    books: Record<string, { title: string }>;
  };
}

/** Something specific to start with: a tape plays, a channel starts, a game opens. */
export type Pick =
  | { kind: "tape"; id: string; title: string; detail: string; colours: { shell: string; label: string } }
  | { kind: "channel"; id: string; title: string; detail: string }
  | { kind: "game"; id: "saanp" | "mines"; title: string; detail: string };

function startPick(p: Pick, onOpen: (id: AppId) => void) {
  if (p.kind === "tape") {
    musicRequest.send({ kind: "tape", id: p.id });
    onOpen("music");
  } else if (p.kind === "channel") {
    tvRequest.send({ kind: "channel", id: p.id });
    onOpen("tv");
  } else onOpen(p.id);
}

const PICK_LABEL = { tape: "Play tape", channel: "Watch channel", game: "Play" } as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** `showPlayer` false while a section is on screen: the bar under the section shows the player then. */
export function HomeView({ data, onOpen, showPlayer }: { data: HomeData; onOpen: (id: AppId) => void; showPlayer: boolean }) {
  const now = useNowPlaying();
  const { counts } = data;
  const tiles: { id: AppId; icon: HubIconName; title: string; line: string; tone: "orange" | "paper" }[] = [
    { id: "music", icon: "music", title: "Music", line: `${plural(counts.songs, "song")} on ${plural(counts.tapes, "tape")}, and your playlists`, tone: "orange" },
    { id: "radio", icon: "radio", title: "Radio", line: "Live stations from India and around the world", tone: "paper" },
    { id: "tv", icon: "tv", title: "Television", line: `${plural(counts.programmes, "programme")} on ${plural(counts.channels, "channel")}`, tone: "orange" },
    { id: "video", icon: "video", title: "Video", line: `${plural(counts.officialChannels, "official channel")} and search`, tone: "paper" },
    { id: "games", icon: "games", title: "Games", line: "Saanp and Mines, with your best scores", tone: "orange" },
    { id: "reading", icon: "reading", title: "Reading", line: `${plural(counts.books, "public-domain book")}, plus your own EPUB and PDF`, tone: "paper" },
  ];

  return (
    <div className="home">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title" className="hero-title" tabIndex={-1}>
            <span>The 90s &amp; 2000s</span> <span className="hero-title-band">entertainment hub</span>
          </h1>
          <p className="hero-lede">Radio, old TV, film songs, arcade games and books, in one place. No sign-up. What you save stays in this browser.</p>
          <div className="hero-actions">
            <button type="button" className="btn btn--primary" onClick={() => onOpen("tv")}>
              <HubIcon name="play" size={20} />
              Watch TV
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => onOpen("radio")}>
              <HubIcon name="radio" size={20} />
              Tune the radio
            </button>
          </div>
        </div>
        <HeroSet onAir={now?.title ?? null} playing={!!now?.playing} />
      </section>

      <nav className="tiles" aria-label="Sections">
        {tiles.map((t) => (
          <a
            key={t.id}
            href={`/?open=${t.id}`}
            className="tile"
            data-tone={t.tone}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onOpen(t.id);
            }}
          >
            <HubIcon name={t.icon} size={34} className="tile-icon" />
            <span className="tile-title">{t.title}</span>
            <span className="tile-line">{t.line}</span>
            <span className="tile-go" aria-hidden>
              <HubIcon name="arrowRight" size={18} />
            </span>
          </a>
        ))}
      </nav>

      <ContinueRow names={data.names} onOpen={onOpen} />

      <div className="home-lower">
        {showPlayer && <NowPlayingPanel variant="card" onOpen={onOpen} />}
        <Picks picks={data.picks} onOpen={onOpen} />
      </div>
    </div>
  );
}

function Picks({ picks, onOpen }: { picks: Pick[]; onOpen: (id: AppId) => void }) {
  const strip = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.8, behavior: "smooth" });
  if (!picks.length) return null;
  return (
    <section className="picks" aria-labelledby="picks-title">
      <div className="picks-head">
        <h2 id="picks-title">Start with one of these</h2>
        <div className="picks-arrows">
          <button type="button" className="round-btn" aria-label="Scroll back" onClick={() => scroll(-1)}>
            <HubIcon name="arrowLeft" size={18} />
          </button>
          <button type="button" className="round-btn" aria-label="Scroll on" onClick={() => scroll(1)}>
            <HubIcon name="arrowRight" size={18} />
          </button>
        </div>
      </div>
      <ul ref={strip} className="picks-strip">
        {picks.map((p) => (
          <li key={`${p.kind}:${p.id}`}>
            <button type="button" className="pick" data-kind={p.kind} aria-label={`${PICK_LABEL[p.kind]}: ${p.title}`} onClick={() => startPick(p, onOpen)}>
              <CardArt kind={p.kind} id={p.id} colours={p.kind === "tape" ? p.colours : undefined} />
              <span className="pick-title">{p.title}</span>
              <span className="pick-detail">{p.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
