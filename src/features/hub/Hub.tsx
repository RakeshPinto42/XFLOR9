"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppContent, type DesktopData } from "@/features/desktop/AppContent";
import { AppErrorBoundary } from "@/features/desktop/AppErrorBoundary";
import { APP_BY_ID, isAppId, type AppId } from "@/features/desktop/apps";
import { useDesktop, wm } from "@/features/desktop/store";
import { focusedId } from "@/features/desktop/windows";
import { getMixer } from "@/lib/sound/browser";
import { HomeView, type HomeData } from "./HomeView";
import { HubIcon, type HubIconName } from "./icons";
import { NowPlayingPanel } from "./NowPlayingPanel";
import type { SearchItem } from "./search";
import { SearchDialog } from "./SearchDialog";
import "./kit.css";
import "./hub.css";

/**
 * XPLOR9's shell: a header, the home page, and one section on screen at a time.
 *
 * Which sections are open is the same store the desktop used (wm): opening a section = opening
 * its window, the section on screen = the focused one, home = every section put away. So
 * everything that already opened windows (the Arcade opening a game, "Open Music" from the
 * player, Settings) keeps working. A section stays mounted once opened, so its player keeps
 * going while you look at another part of the site, as a minimised window did.
 *
 * The address follows: /?open=<section> (Back and Forward work, links can be shared).
 */

const NAV: { id: AppId; icon: HubIconName; label: string }[] = [
  { id: "music", icon: "music", label: "Music" },
  { id: "radio", icon: "radio", label: "Radio" },
  { id: "tv", icon: "tv", label: "Television" },
  { id: "video", icon: "video", label: "Video" },
  { id: "games", icon: "games", label: "Games" },
  { id: "reading", icon: "reading", label: "Reading" },
];

/** The games open as part of Games in the navigation. */
const navOf = (id: AppId | "home") => (id === "saanp" || id === "mines" ? "games" : id);

const SITE_TITLE = "XPLOR9: the 90s & 2000s entertainment hub";

function goHome() {
  for (const w of wm.get().windows) if (!w.minimized) wm.minimize(w.id as AppId);
}

function fromAddress() {
  const id = new URLSearchParams(window.location.search).get("open");
  if (isAppId(id)) wm.open(id);
  else goHome();
}

export function Hub({ data, home, searchItems }: { data: DesktopData; home: HomeData; searchItems: SearchItem[] }) {
  const desktop = useDesktop();
  const view: AppId | "home" = (focusedId(desktop) as AppId | null) ?? "home";
  const userMoved = useRef(false);

  // The address decides where we start, and Back/Forward move between sections.
  useEffect(() => {
    getMixer(); // listens for the first gesture, so sound can start
    fromAddress();
    window.addEventListener("popstate", fromAddress);
    document.documentElement.dataset.hubReady = "true";
    return () => {
      window.removeEventListener("popstate", fromAddress);
      delete document.documentElement.dataset.hubReady;
    };
  }, []);

  // ...and follows whatever opened (also from inside a section, like a game from the Arcade).
  // Not on the first render: the address hasn't been read yet, and would be overwritten.
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      return;
    }
    const want = view === "home" ? "/" : `/?open=${view}`;
    if (window.location.pathname + window.location.search !== want) window.history.pushState(null, "", want);
    document.title = view === "home" ? SITE_TITLE : `${APP_BY_ID[view].title} | XPLOR9`;
    if (!userMoved.current) return;
    userMoved.current = false;
    // Keyboard and screen-reader users land on the new section's heading, not back at the top.
    if (view === "home") document.getElementById("hero-title")?.focus({ preventScroll: true });
    else document.getElementById(`section-${view}-title`)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [view]);

  const go = useCallback((to: AppId | "home") => {
    userMoved.current = true;
    if (to === "home") goHome();
    else wm.open(to);
  }, []);
  const open = useCallback((id: AppId) => go(id), [go]);

  const current = navOf(view);

  // Search: the header button, or "/" anywhere outside a text field.
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      setFinding(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="hub" data-mode={view === "home" ? "home" : "section"}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="hub-header">
        <NavLink className="hub-logo" aria-label="XPLOR9 home" to="home" current={current} go={go}>
          <svg viewBox="0 0 150 56" aria-hidden className="hub-logo-splash">
            <path d="M14 12c18-12 40-4 58-8 22-4 44-6 62 6 14 10 18 28 10 40-8 12-26 8-40 10-20 2-38 6-58 2-16-4-34-2-42-16-6-12-2-26 10-34z" />
          </svg>
          <span className="hub-logo-type">
            XPLOR<span className="hub-logo-nine">9</span>
          </span>
        </NavLink>
        <nav className="hub-nav" aria-label="Main">
          <ul>
            <li>
              <NavLink className="hub-nav-link" to="home" current={current} go={go}>
                <HubIcon name="home" size={20} />
                Home
              </NavLink>
            </li>
            {NAV.map((n) => (
              <li key={n.id}>
                <NavLink className="hub-nav-link" to={n.id} current={current} go={go}>
                  <HubIcon name={n.icon} size={20} />
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hub-tools">
          <button type="button" className="hub-tool" aria-label="Search XPLOR9" aria-keyshortcuts="/" title="Search XPLOR9 (press /)" onClick={() => setFinding(true)}>
            <HubIcon name="search" size={22} />
          </button>
          <NavLink className="hub-tool" aria-label="Notes" title="Notes" to="notepad" current={current} go={go}>
            <HubIcon name="notes" size={22} />
          </NavLink>
          <NavLink className="hub-tool" aria-label="Settings" title="Settings" to="control" current={current} go={go}>
            <HubIcon name="settings" size={22} />
          </NavLink>
        </div>
      </header>

      <main id="main" className="hub-main">
        <div hidden={view !== "home"} className="hub-home">
          <HomeView data={home} onOpen={open} showPlayer={view === "home"} />
          <footer className="hub-footer">
            <p>XPLOR9 has no accounts. Favourites, playlists, scores, notes and reading progress stay in this browser. Back them up from Settings.</p>
          </footer>
        </div>

        {desktop.windows.map((w) => {
          const app = APP_BY_ID[w.id as AppId];
          // A game asks for the size it needs (Mines grows with its level); the frame follows.
          const isGame = app.id === "saanp" || app.id === "mines";
          return (
            <section key={app.id} className="stage" data-app={app.id} hidden={view !== app.id} aria-labelledby={`section-${app.id}-title`}>
              <div className="stage-head">
                <h1 id={`section-${app.id}-title`} className="stage-title" tabIndex={-1}>
                  {app.title}
                </h1>
                <p className="stage-blurb">{app.blurb}</p>
                {isGame && (
                  <NavLink className="stage-back" to="games" current={current} go={go}>
                    <HubIcon name="arrowLeft" size={18} />
                    All games
                  </NavLink>
                )}
              </div>
              <div className="stage-body" data-fit={isGame ? "game" : undefined} style={isGame ? { maxWidth: w.w, maxHeight: w.h } : undefined}>
                <AppErrorBoundary
                  title={app.title}
                  onClose={() => {
                    wm.close(app.id);
                    go("home");
                  }}
                >
                  <AppContent id={app.id} data={data} />
                </AppErrorBoundary>
              </div>
            </section>
          );
        })}
      </main>

      {view !== "home" && <NowPlayingPanel variant="bar" onOpen={open} here={view} />}
      <SearchDialog open={finding} onClose={() => setFinding(false)} items={searchItems} onOpen={open} />
    </div>
  );
}

/** A real link (opens in a new tab with Ctrl/Cmd-click); a plain click moves within the page. */
function NavLink({
  to,
  current,
  go,
  children,
  ...rest
}: { to: AppId | "home"; current: string; go: (to: AppId | "home") => void } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">) {
  return (
    <a
      {...rest}
      href={to === "home" ? "/" : `/?open=${to}`}
      aria-current={current === to ? "page" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}
