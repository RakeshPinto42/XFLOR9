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
import type { SearchItem } from "@/features/hub/search";
import { APPS } from "@/features/desktop/apps";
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
const tapes: Pick[] = cassettes.map((c) => ({ kind: "tape", id: c.id, title: c.name, detail: `${count(c.tracks.length, "song")}`, colours: c.colours }));
const channels: Pick[] = tv.channels.map((c) => ({ kind: "channel", id: c.id, title: c.name, detail: `${count(c.programmes.length, "programme")} on TV` }));
const games: Pick[] = [
  { kind: "game", id: "saanp", title: "Saanp", detail: "Snake game" },
  { kind: "game", id: "mines", title: "Mines", detail: "Minefield puzzle" },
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
  names: {
    songs: Object.fromEntries(cassettes.flatMap((c) => c.tracks.map((t) => [t.id, { title: t.title, tape: c.name, colours: c.colours }]))),
    programmes: Object.fromEntries(tv.channels.flatMap((c) => c.programmes.map((p) => [p.id, { title: p.title, channel: c.name }]))),
    books: Object.fromEntries(BOOKS.map((b) => [b.id, { title: b.title }])),
  },
};

/** What the site-wide search can find in the catalogues (this browser's own things are added there). */
const searchItems: SearchItem[] = [
  ...APPS.filter((a) => a.id !== "saanp" && a.id !== "mines").map((a) => ({ kind: "section" as const, id: a.id, title: a.title, detail: a.blurb })),
  ...cassettes.flatMap((c) =>
    c.tracks.map((t) => ({ kind: "song" as const, id: t.id, title: t.title, detail: [t.artist, t.film, t.year].filter(Boolean).join(", "), also: c.name })),
  ),
  ...cassettes.map((c) => ({ kind: "tape" as const, id: c.id, title: c.name, detail: count(c.tracks.length, "song") })),
  ...tv.channels.flatMap((c) => c.programmes.map((p) => ({ kind: "programme" as const, id: p.id, title: p.title, detail: [c.name, p.year].filter(Boolean).join(", ") }))),
  ...tv.channels.map((c) => ({ kind: "channel" as const, id: c.id, title: c.name, detail: count(c.programmes.length, "programme") })),
  ...BOOKS.map((b) => ({ kind: "book" as const, id: b.id, title: b.title, detail: b.authors.join(", ") })),
  { kind: "game", id: "saanp", title: "Saanp", detail: "Snake game" },
  { kind: "game", id: "mines", title: "Mines", detail: "Minefield puzzle" },
];

export default function Home() {
  return <HubLoader data={data} home={home} searchItems={searchItems} />;
}
