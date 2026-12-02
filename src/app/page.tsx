import officialRaw from "../../content/media/official-sources.json";
import musicRaw from "../../content/music/catalogue.json";
import tvRaw from "../../content/tv/catalogue.json";
import { parseOfficialChannels } from "@/features/media/catalogue";
import { parseMusicCatalogue } from "@/features/music/catalogue";
import { BOOKS } from "@/features/reading/books";
import { parseTvCatalogue } from "@/features/tv/catalogue";
import type { DesktopData } from "@/features/desktop/AppContent";
import type { HomeData, Pick } from "@/features/hub/HomeView";
import { HubLoader } from "@/features/hub/HubLoader";
import type { FeaturedVideo } from "@/features/video/VideoApp";

/**
 * XPLOR9's home and sections. Catalogues are validated here at build time: an invalid catalogue,
 * or an item from a channel that isn't on the verified allow-list, fails the build.
 */
const official = parseOfficialChannels(officialRaw);
const uploaders = Object.fromEntries([...official.values()].map((c) => [c.channelId, c.name]));
const tv = parseTvCatalogue(tvRaw, official);
const cassettes = parseMusicCatalogue(musicRaw, official);

const uploaderOf = (r: { basis: string; uploaderChannelId?: string }) => (r.basis === "official-upload" && r.uploaderChannelId ? (uploaders[r.uploaderChannelId] ?? "") : "");

/** Video's Featured list: every YouTube item already in the TV and Music catalogues. */
const featured: FeaturedVideo[] = [
  ...tv.channels.flatMap((c) =>
    c.programmes
      .filter((p) => p.source.provider === "youtube" || p.source.provider === "youtube-playlist")
      .map((p) => ({ id: `tv:${p.id}`, title: p.title, meta: [c.name, p.year].filter(Boolean).join(", "), uploader: uploaderOf(p.rights), source: p.source })),
  ),
  ...cassettes.flatMap((c) =>
    c.tracks
      .filter((t) => t.source.provider === "youtube")
      .map((t) => ({ id: `music:${t.id}`, title: t.title, meta: [t.film, t.year].filter(Boolean).join(", "), uploader: uploaderOf(t.rights), source: t.source })),
  ),
];

const data: DesktopData = {
  tv: { catalogue: tv, uploaders },
  music: { cassettes, uploaders },
  video: { channels: [...official.values()].map(({ channelId, name, owner }) => ({ channelId, name, owner })), featured },
};

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** Home page picks: tapes, TV channels and the two games, taken in turn so the row is mixed. */
const tapes: Pick[] = cassettes.map((c) => ({ id: `tape:${c.id}`, kind: "tape", title: c.name, detail: `${count(c.tracks.length, "song")} in Music`, open: "music", colours: c.colours }));
const channels: Pick[] = tv.channels.map((c) => ({ id: `channel:${c.id}`, kind: "channel", title: c.name, detail: `${count(c.programmes.length, "programme")} on TV`, open: "tv" }));
const games: Pick[] = [
  { id: "game:saanp", kind: "game", title: "Saanp", detail: "Snake game", open: "saanp" },
  { id: "game:mines", kind: "game", title: "Mines", detail: "Minefield puzzle", open: "mines" },
];
const picks: Pick[] = [];
for (let i = 0; i < Math.max(tapes.length, channels.length, games.length); i++) for (const list of [tapes, channels, games]) if (list[i]) picks.push(list[i]);

const home: HomeData = {
  counts: {
    tapes: cassettes.length,
    songs: cassettes.reduce((n, c) => n + c.tracks.length, 0),
    channels: tv.channels.length,
    programmes: tv.channels.reduce((n, c) => n + c.programmes.length, 0),
    officialChannels: official.size,
    books: BOOKS.length,
  },
  picks: picks.slice(0, 12),
};

export default function Home() {
  return <HubLoader data={data} home={home} />;
}
