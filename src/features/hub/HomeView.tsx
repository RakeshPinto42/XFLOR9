"use client";

import { useRef } from "react";
import type { AppId } from "@/features/desktop/apps";
import { HeroSet } from "./HeroSet";
import { HubIcon, type HubIconName } from "./icons";
import { NowPlayingPanel } from "./NowPlayingPanel";
import { useNowPlaying } from "./nowPlaying";

/** Facts for the home page, counted from the real catalogues on the server. */
export interface HomeData {
  counts: { tapes: number; songs: number; channels: number; programmes: number; officialChannels: number; books: number };
  picks: Pick[];
}

/** Something specific to start with: a tape, a TV channel or a game. */
export interface Pick {
  id: string;
  kind: "tape" | "channel" | "game";
  title: string;
  detail: string;
  open: AppId;
  /** Tapes carry their own shell and label colours from the catalogue. */
  colours?: { shell: string; label: string };
}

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
          <li key={p.id}>
            <button type="button" className="pick" data-kind={p.kind} onClick={() => onOpen(p.open)}>
              <PickArt pick={p} />
              <span className="pick-title">{p.title}</span>
              <span className="pick-detail">{p.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PickArt({ pick }: { pick: Pick }) {
  if (pick.kind === "tape") {
    const c = pick.colours ?? { shell: "#2b1240", label: "#ffd23f" };
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="7" fill={c.shell} />
        <rect x="10" y="9" width="100" height="38" rx="4" fill={c.label} />
        <rect x="28" y="20" width="64" height="18" rx="9" fill="#1d0c2c" opacity=".85" />
        <circle cx="42" cy="29" r="6" fill={c.label} />
        <circle cx="78" cy="29" r="6" fill={c.label} />
        <path d="M30 74l6-14h48l6 14" fill="#000" opacity=".25" />
      </svg>
    );
  }
  if (pick.kind === "channel") {
    return (
      <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
        <rect x="2" y="2" width="116" height="72" rx="12" fill="var(--hub-plum)" />
        <rect x="10" y="9" width="80" height="58" rx="10" fill="var(--hub-screen)" />
        <path d="M14 22h72M14 30h72M14 38h72M14 46h72M14 54h72" stroke="#fff" strokeOpacity=".12" strokeWidth="2" />
        <path d="M34 38l10-14 10 14 8-8 10 8" fill="none" stroke="var(--hub-yellow)" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="104" cy="24" r="6" fill="var(--hub-orange)" />
        <circle cx="104" cy="44" r="6" fill="var(--hub-orange)" />
      </svg>
    );
  }
  return pick.id === "game:saanp" ? (
    <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
      <rect x="2" y="2" width="116" height="72" rx="10" fill="#1f6b3a" />
      <path d="M18 54h28V30h30v14h22" fill="none" stroke="var(--hub-yellow)" strokeWidth="8" strokeLinejoin="round" />
      <rect x="94" y="40" width="10" height="8" fill="var(--hub-plum)" />
      <circle cx="30" cy="22" r="6" fill="var(--hub-orange)" />
    </svg>
  ) : (
    <svg viewBox="0 0 120 76" className="pick-art" aria-hidden>
      <rect x="2" y="2" width="116" height="72" rx="10" fill="#c9cfe0" />
      {[0, 1, 2, 3, 4, 5].map((c) =>
        [0, 1, 2, 3].map((r) => <rect key={`${c}-${r}`} x={12 + c * 16} y={8 + r * 16} width="14" height="14" rx="2" fill={(c + r) % 3 ? "#eef1f8" : "#aab2c8"} />),
      )}
      <text x="35" y="35" fontSize="12" fontWeight="800" fill="#1f4fd1" textAnchor="middle">
        1
      </text>
      <text x="67" y="51" fontSize="12" fontWeight="800" fill="#1f7a3a" textAnchor="middle">
        2
      </text>
      <circle cx="83" cy="29" r="5" fill="var(--hub-plum)" />
    </svg>
  );
}
