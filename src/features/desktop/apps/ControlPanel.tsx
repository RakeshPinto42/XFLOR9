"use client";

import { useState } from "react";
import { soundPrefs, useSoundPrefs } from "@/lib/sound/browser";
import { setDesktopPrefs, useDesktopPrefs } from "../store";
import { DataPanel, pendingDataNotice } from "./DataPanel";

/** Settings: sound, your data (backup, restore, storage) and About. */

type Tab = "sound" | "data" | "about";
const TABS: { id: Tab; label: string }[] = [
  { id: "sound", label: "Sound" },
  { id: "data", label: "Your data" },
  { id: "about", label: "About" },
];

export function ControlPanel() {
  // After a restore or clear, XPLOR9 reloads and Settings reopens on Your data with the result.
  const [tab, setTab] = useState<Tab>(() => (pendingDataNotice() ? "data" : "sound"));
  return (
    <div className="flex h-full flex-col bg-[var(--xp-face)] p-3 text-[13px] text-[var(--ui-text)]">
      <div role="tablist" aria-label="Settings" className="flex flex-wrap gap-0.5">
        {TABS.map((t) => (
          <button key={t.id} id={`cp-tab-${t.id}`} role="tab" type="button" aria-selected={tab === t.id} aria-controls="cp-panel" onClick={() => setTab(t.id)} className="xp-tab">
            {t.label}
          </button>
        ))}
      </div>
      <div id="cp-panel" role="tabpanel" aria-labelledby={`cp-tab-${tab}`} className="xp-tabpanel min-h-0 flex-1 overflow-auto p-4">
        {tab === "sound" && <Sound />}
        {tab === "data" && <DataPanel />}
        {tab === "about" && <About />}
      </div>
    </div>
  );
}

function Sound() {
  const prefs = useDesktopPrefs();
  const sound = useSoundPrefs();
  const volume = Math.round(sound.master * 100);
  return (
    <div className="max-w-md space-y-5">
      <div>
        <label htmlFor="cp-volume" className="mb-1 block font-bold">
          Volume
        </label>
        <div className="flex items-center gap-3">
          <span aria-hidden>Low</span>
          <input
            id="cp-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            value={volume}
            onChange={(e) => soundPrefs.set((p) => ({ ...p, master: Number(e.target.value) / 100 }))}
            aria-valuetext={`${volume}%`}
            className="flex-1"
          />
          <span aria-hidden>High</span>
        </div>
        <p className="mt-1 opacity-80">Sets the radio, Music&apos;s records and interface sounds. YouTube and Internet Archive players have their own volume.</p>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={!sound.soundOn} onChange={(e) => soundPrefs.set((p) => ({ ...p, soundOn: !e.target.checked }))} />
        Mute
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={prefs.systemSounds} onChange={(e) => setDesktopPrefs({ systemSounds: e.target.checked })} />
        Play interface sounds (opening games)
      </label>
    </div>
  );
}

function About() {
  return (
    <div className="max-w-prose space-y-3 leading-relaxed">
      <p className="logo-mark text-3xl">XPLOR9</p>
      <p>The 90s &amp; 2000s entertainment hub: radio, television, music, video, games and a reading room.</p>
      <p>
        Everything XPLOR9 remembers (favourites, playlists, scores, notes, reading progress) stays in this browser. Videos play in YouTube&apos;s and the Internet
        Archive&apos;s own players; radio streams come straight from each station.
      </p>
      <p>Every illustration, icon and sound here was made for XPLOR9.</p>
    </div>
  );
}
