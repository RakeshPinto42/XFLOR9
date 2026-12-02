"use client";

import { APP_BY_ID, type AppId } from "@/features/desktop/apps";
import { soundPrefs, useSoundPrefs } from "@/lib/sound/browser";
import { HubIcon } from "./icons";
import { useNowPlaying, type NowPlaying } from "./nowPlaying";

/**
 * What's playing, with its controls. "card" sits on the home page (and says so when nothing is
 * playing); "bar" docks under a section and only appears while something is loaded.
 */
export function NowPlayingPanel({ variant, onOpen, here }: { variant: "card" | "bar"; onOpen: (id: AppId) => void; here?: AppId }) {
  const now = useNowPlaying();
  if (!now && variant === "bar") return null;
  return (
    <section className={`np np--${variant}`} aria-label={now ? `Now playing: ${now.title}` : "Now playing"} data-testid="now-playing" data-playing={now?.playing || undefined}>
      {variant === "card" && (
        <h2 className="np-heading">
          <Meter on={!!now?.playing} />
          Now playing
        </h2>
      )}
      {now ? <Playing now={now} variant={variant} onOpen={onOpen} here={here} /> : <Nothing onOpen={onOpen} />}
    </section>
  );
}

function Playing({ now, variant, onOpen, here }: { now: NowPlaying; variant: "card" | "bar"; onOpen: (id: AppId) => void; here?: AppId }) {
  return (
    <div className="np-body">
      {variant === "card" ? <Art kind={now.kind} playing={now.playing} /> : <Meter on={now.playing} />}
      <div className="np-text">
        <p className="np-title" title={now.title}>
          {now.title}
        </p>
        <p className="np-sub">
          <span className="np-status" data-problem={now.problem || undefined} aria-live="polite">
            {now.status}
          </span>
          {now.subtitle && <span className="np-subtitle"> {now.subtitle}</span>}
        </p>
      </div>
      <div className="np-controls" role="group" aria-label="Now playing controls">
        {now.skip && (
          <button type="button" className="np-btn" aria-label="Previous song" onClick={now.skip.prev}>
            <HubIcon name="prev" size={20} />
          </button>
        )}
        {now.toggle ? (
          <button type="button" className="np-btn np-btn--main" aria-label={now.problem ? "Retry playback" : now.playing ? "Pause playback" : "Resume playback"} onClick={now.toggle} disabled={now.busy}>
            <HubIcon name={now.playing ? "pause" : "play"} size={22} />
          </button>
        ) : (
          <span className="np-note">Stop it here, or open its section to pause.</span>
        )}
        {now.skip && (
          <button type="button" className="np-btn" aria-label="Next song" onClick={now.skip.next}>
            <HubIcon name="next" size={20} />
          </button>
        )}
        <button type="button" className="np-btn" aria-label="Stop playback" onClick={now.stop}>
          <HubIcon name="stop" size={18} />
        </button>
      </div>
      <div className="np-tail">
        {now.sharedVolume && <Volume />}
        {now.app !== here && (
          <button type="button" className="np-link" onClick={() => onOpen(now.app)}>
            Open {APP_BY_ID[now.app].title}
          </button>
        )}
      </div>
    </div>
  );
}

function Nothing({ onOpen }: { onOpen: (id: AppId) => void }) {
  return (
    <div className="np-empty">
      <p>Nothing is playing. Tune in to a station or put on a tape.</p>
      <div className="np-empty-actions">
        <button type="button" className="np-pill" onClick={() => onOpen("radio")}>
          <HubIcon name="radio" size={18} />
          Open Radio
        </button>
        <button type="button" className="np-pill" onClick={() => onOpen("music")}>
          <HubIcon name="music" size={18} />
          Open Music
        </button>
      </div>
    </div>
  );
}

/** Level-meter bars: they move only while sound is actually playing. Decorative; the status text says the same. */
function Meter({ on }: { on: boolean }) {
  return (
    <span className="np-meter" data-on={on || undefined} aria-hidden>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/** A cassette for music, a little set for TV and video, a dial for radio. Reels turn while playing. */
function Art({ kind, playing }: { kind: NowPlaying["kind"]; playing: boolean }) {
  return (
    <div className="np-art" data-kind={kind} data-playing={playing || undefined} aria-hidden>
      {kind === "music" ? (
        <svg viewBox="0 0 120 80">
          <rect x="3" y="3" width="114" height="74" rx="8" fill="var(--hub-paper)" stroke="var(--hub-plum)" strokeWidth="3" />
          <rect x="12" y="11" width="96" height="40" rx="4" fill="var(--hub-orange)" />
          <rect x="26" y="22" width="68" height="20" rx="10" fill="var(--hub-plum)" />
          <g className="np-reel" style={{ transformOrigin: "40px 32px" }}>
            <circle cx="40" cy="32" r="7" fill="var(--hub-paper)" />
            <path d="M40 26v12M34 32h12" stroke="var(--hub-plum)" strokeWidth="2" />
          </g>
          <g className="np-reel" style={{ transformOrigin: "80px 32px" }}>
            <circle cx="80" cy="32" r="7" fill="var(--hub-paper)" />
            <path d="M80 26v12M74 32h12" stroke="var(--hub-plum)" strokeWidth="2" />
          </g>
          <path d="M30 77l6-14h48l6 14" fill="none" stroke="var(--hub-plum)" strokeWidth="3" />
        </svg>
      ) : kind === "radio" ? (
        <svg viewBox="0 0 120 80">
          <rect x="3" y="10" width="114" height="67" rx="10" fill="var(--hub-orange)" stroke="var(--hub-plum)" strokeWidth="3" />
          <path d="M20 10 88 -2" stroke="var(--hub-plum)" strokeWidth="3" strokeLinecap="round" />
          <rect x="14" y="22" width="56" height="20" rx="3" fill="var(--hub-paper)" stroke="var(--hub-plum)" strokeWidth="2" />
          <path d="M20 32h44" stroke="var(--hub-plum)" strokeWidth="1.5" strokeDasharray="2 4" />
          <rect className="np-needle" x="38" y="24" width="3" height="16" fill="var(--hub-orange-deep)" />
          <circle cx="92" cy="40" r="15" fill="var(--hub-plum)" />
          <circle cx="92" cy="40" r="6" fill="var(--hub-yellow)" />
          <path d="M14 54h56M14 62h56M14 70h40" stroke="var(--hub-plum)" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        </svg>
      ) : (
        <svg viewBox="0 0 120 80">
          <rect x="3" y="3" width="114" height="70" rx="12" fill="var(--hub-orange)" stroke="var(--hub-plum)" strokeWidth="3" />
          <rect x="12" y="11" width="74" height="54" rx="9" fill="var(--hub-screen)" />
          <path className="np-scan" d="M16 22h66M16 30h66M16 38h66M16 46h66M16 54h66" stroke="#fff" strokeOpacity=".14" strokeWidth="2" />
          <circle cx="102" cy="24" r="7" fill="var(--hub-plum)" />
          <circle cx="102" cy="44" r="7" fill="var(--hub-plum)" />
        </svg>
      )}
    </div>
  );
}

function Volume() {
  const sound = useSoundPrefs();
  const muted = !sound.soundOn;
  const volume = Math.round(sound.master * 100);
  return (
    <div className="np-volume">
      <button
        type="button"
        className="np-btn np-btn--small"
        aria-label={muted ? "Unmute" : "Mute"}
        aria-pressed={muted}
        onClick={() => soundPrefs.set((p) => ({ ...p, soundOn: !p.soundOn }))}
      >
        <HubIcon name={muted || volume === 0 ? "muted" : "volume"} size={18} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={volume}
        aria-label="Volume"
        aria-valuetext={`${volume}%`}
        onChange={(e) => soundPrefs.set((p) => ({ ...p, master: Number(e.target.value) / 100 }))}
      />
    </div>
  );
}
