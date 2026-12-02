"use client";

import dynamic from "next/dynamic";
import type { DesktopData } from "@/features/desktop/AppContent";
import type { HomeData } from "./HomeView";
import type { SearchItem } from "./search";

/**
 * The hub runs in the browser only (where to start depends on the address, and the players
 * live in the browser). Until it loads, the page shows the site's background and a status line.
 */
const Hub = dynamic(() => import("./Hub").then((m) => m.Hub), {
  ssr: false,
  loading: () => (
    <p className="grid min-h-dvh place-items-center bg-[#fff3e3] font-bold text-[#2b1240]" role="status">
      Loading XPLOR9…
    </p>
  ),
});

export function HubLoader({ data, home, searchItems }: { data: DesktopData; home: HomeData; searchItems: SearchItem[] }) {
  return <Hub data={data} home={home} searchItems={searchItems} />;
}
