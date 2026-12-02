import { expect, test, type Page } from "@playwright/test";

/**
 * The hub: the home page (real counts, nothing invented), navigation between sections with the
 * address following (Back and Forward work, links can be shared), keyboard focus landing on the
 * section, sections that keep running in the background, Settings, and the phone layout.
 */

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors, "uncaught page errors").toEqual([]));

const section = (page: Page, app: string) => page.locator(`[data-app="${app}"]`);
const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function home(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html[data-hub-ready]")).toHaveCount(1);
}

test("home: hero, six sections with counts from the catalogues, and an honest empty player", async ({ page }) => {
  await home(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/The 90s & 2000s\s+entertainment hub/);
  const tiles = page.getByRole("navigation", { name: "Sections" }).getByRole("link");
  await expect(tiles).toHaveCount(6);
  await expect(tiles.filter({ hasText: "Music" })).toContainText(/\d+ songs on \d+ tapes/);
  await expect(tiles.filter({ hasText: "Reading" })).toContainText(/\d+ public-domain books/);
  await expect(page.getByTestId("now-playing")).toContainText("Nothing is playing");
  await expect(page.getByRole("region", { name: "Start with one of these" }).getByRole("button").first()).toBeVisible();
});

test("navigation: the address follows, Back and Forward work, focus lands on the section", async ({ page }) => {
  await home(page);
  await nav(page).getByRole("link", { name: "Television" }).click();
  await expect(page).toHaveURL(/\?open=tv$/);
  await expect(section(page, "tv")).toBeVisible();
  await expect(page.locator("#section-tv-title")).toBeFocused();
  await expect(nav(page).getByRole("link", { name: "Television" })).toHaveAttribute("aria-current", "page");

  await nav(page).getByRole("link", { name: "Games" }).click();
  await section(page, "games").getByRole("button", { name: "Play Saanp" }).click();
  await expect(page).toHaveURL(/\?open=saanp$/);
  await expect(nav(page).getByRole("link", { name: "Games" })).toHaveAttribute("aria-current", "page");

  await page.goBack();
  await expect(section(page, "games")).toBeVisible();
  await page.goBack();
  await expect(section(page, "tv")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".hub-home")).toBeVisible();
  await expect(section(page, "tv")).toBeHidden();
  await page.goForward();
  await expect(section(page, "tv")).toBeVisible();
  await expect(page).toHaveTitle("Television | XPLOR9");
});

test("links work as links: a shared address opens its section, old addresses too", async ({ page }) => {
  await home(page, "/?open=reading");
  await expect(section(page, "reading")).toBeVisible();
  for (const [path, app] of [
    ["/radio", "radio"],
    ["/games", "games"],
    ["/music", "music"],
  ] as const) {
    await page.goto(path);
    await expect(section(page, app)).toBeVisible();
  }
  await expect(nav(page).getByRole("link", { name: "Radio" })).toHaveAttribute("href", "/?open=radio");
});

test("a section keeps its state while you look elsewhere", async ({ page }) => {
  await home(page, "/?open=notepad");
  await page.locator("#notepad-text").fill("Shopping: Parle-G, Rasna");
  await nav(page).getByRole("link", { name: "Home" }).click();
  await expect(section(page, "notepad")).toBeHidden();
  await page.getByRole("link", { name: "Notes" }).click();
  await expect(page.locator("#notepad-text")).toHaveValue("Shopping: Parle-G, Rasna");
  await expect(section(page, "notepad").getByText("Saved in this browser")).toBeVisible();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator("#notepad-text")).toHaveValue("Shopping: Parle-G, Rasna");
});

test("Reading Room opens inside its section without its own top bar", async ({ page }) => {
  await home(page);
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: /Reading/ }).click();
  const frame = page.frameLocator('iframe[title="Reading Room"]');
  await expect(frame.getByRole("heading", { name: "Reading Room", level: 1 })).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByRole("link", { name: "Back to XPLOR9" })).toBeHidden();
  // On its own, the page keeps the way back.
  await page.goto("/reading");
  await expect(page.getByRole("link", { name: "Back to XPLOR9" })).toBeVisible();
});

test("Video: nothing loads from YouTube before a choice; a bad link is refused", async ({ page }) => {
  const youtube: string[] = [];
  page.on("request", (r) => /youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname) && youtube.push(r.url()));
  await page.route(/youtube(-nocookie)?\.com/, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>player</title>" }));
  await home(page);
  await nav(page).getByRole("link", { name: "Video" }).click();
  await expect(section(page, "video").getByText("Search YouTube, pick a video or channel, or paste a link.")).toBeVisible();
  await page.getByLabel("Address").fill("https://example.com/watch?v=dQw4w9WgXcQ");
  await page.locator("form").filter({ has: page.getByLabel("Address") }).getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator("#video-link-error")).toContainText("Only links to youtube.com or youtu.be");
  expect(youtube).toEqual([]);
  await page.getByLabel("Address").fill("https://youtu.be/dQw4w9WgXcQ");
  await page.locator("form").filter({ has: page.getByLabel("Address") }).getByRole("button", { name: "Play", exact: true }).click();
  const src = await section(page, "video").getByTestId("embed-player").getAttribute("src");
  expect(new URL(src!).origin + new URL(src!).pathname).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
});

test("Settings: sound, your data and about; volume and mute are remembered", async ({ page }) => {
  await home(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(section(page, "control").getByRole("tab")).toHaveText(["Sound", "Your data", "About"]);
  await section(page, "control").getByRole("slider", { name: "Volume" }).fill("40");
  await section(page, "control").getByRole("checkbox", { name: "Mute" }).check();
  await page.reload();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("xplor9.sound.prefs")!));
  expect(saved).toMatchObject({ master: 0.4, soundOn: false });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("no sideways scrolling; the menu scrolls, a section fills the width", async ({ page }) => {
    await home(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: /Games/ }).tap();
    await expect(section(page, "games")).toBeVisible();
    const box = (await section(page, "games").boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(389);
    await nav(page).getByRole("link", { name: "Reading" }).tap();
    await expect(section(page, "reading")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

// ---------------------------------------------------------------- cards that start something

/** YouTube stand-in: reports ready + playing, so nothing leaves the machine. */
async function stubYouTube(page: Page) {
  await page.route("https://www.youtube-nocookie.com/embed/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<body style="margin:0;background:#123;color:#fff">stand-in<script>
        let started=false; const send=(o)=>parent.postMessage(JSON.stringify(o),"*");
        addEventListener("message",(e)=>{ try{ const m=JSON.parse(e.data);
          if(m.event==="listening" && !started){ started=true; send({event:"onReady"}); send({event:"onStateChange",info:1}); }
        }catch{} });
      </script></body>`,
    }),
  );
}
const picks = (page: Page) => page.getByRole("region", { name: "Start with one of these" });

test("a tape card plays that tape in Music; a channel card starts that channel on TV", async ({ page }) => {
  await stubYouTube(page);
  await home(page);
  await picks(page).getByRole("button", { name: "Play tape: Shaadi Season" }).click();
  const music = section(page, "music");
  await expect(music.getByRole("region", { name: "Media library" }).getByRole("heading", { name: "Shaadi Season" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("now-playing")).toHaveAttribute("aria-label", "Now playing: Pehla Pehla Pyaar");

  await nav(page).getByRole("link", { name: "Home" }).click();
  await picks(page).getByRole("button", { name: "Watch channel: Story Hour" }).click();
  await expect(section(page, "tv")).toBeVisible();
  await expect(page.getByTestId("now-playing")).toHaveAttribute("aria-label", "Now playing: Tehreer: Munshi Premchand Ki", { timeout: 30_000 });
});

/** Writes one reading-progress record the way the reader saves it (database version 3). */
async function seedReadingProgress(page: Page, bookId: string, fraction: number) {
  await page.evaluate(
    async ({ bookId, fraction }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("xplor9-reading", 3);
        req.onupgradeneeded = () => {
          const d = req.result;
          d.createObjectStore("progress", { keyPath: "bookKey" });
          d.createObjectStore("bookmarks", { keyPath: "id" }).createIndex("byBook", "bookKey");
          d.createObjectStore("favourites", { keyPath: "bookKey" });
          d.createObjectStore("recent", { keyPath: "bookKey" });
          d.createObjectStore("imports", { keyPath: "id" });
          d.createObjectStore("importFiles", { keyPath: "id" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("progress", "readwrite");
        tx.objectStore("progress").put({ bookKey: `cat:${bookId}`, cfi: "epubcfi(/6/4!/4/2/1:0)", fraction, chapter: null, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { bookId, fraction },
  );
}

test("pick up where you left off: nothing on a first visit, then the last song, programme and book", async ({ page }) => {
  await stubYouTube(page);
  await home(page);
  await expect(page.getByRole("region", { name: "Pick up where you left off" })).toHaveCount(0);

  await page.evaluate(() => {
    localStorage.setItem("xplor9.music.recents", JSON.stringify(["pehla-pehla-pyaar", "dheere-dheere"]));
    localStorage.setItem("xplor9.tv.recents", JSON.stringify(["tehreer"]));
  });
  await seedReadingProgress(page, "treasure-island", 0.42);
  await page.reload();
  const row = page.getByRole("region", { name: "Pick up where you left off" });
  await expect(row.getByRole("button")).toHaveCount(3);
  await expect(row.getByRole("button", { name: "Continue reading Treasure Island" })).toContainText("42% read");

  await row.getByRole("button", { name: "Continue reading Treasure Island" }).click();
  await expect(page.locator('iframe[title="Reading Room"]')).toHaveAttribute("src", "/reading/treasure-island/read");

  await nav(page).getByRole("link", { name: "Home" }).click();
  await row.getByRole("button", { name: "Play Pehla Pehla Pyaar" }).click();
  await expect(section(page, "music")).toBeVisible();
  await expect(page.getByTestId("now-playing")).toHaveAttribute("aria-label", "Now playing: Pehla Pehla Pyaar", { timeout: 30_000 });
});

// ---------------------------------------------------------------- find anything

const finder = (page: Page) => page.getByRole("dialog", { name: "Search XPLOR9" });
const findBox = (page: Page) => finder(page).getByRole("searchbox");

const STATION = {
  id: "00000002-0000-4000-8000-000000000002",
  name: "Evergreen Melodies FM",
  streamUrl: "https://stream1.radio.test/live",
  homepage: null,
  favicon: null,
  country: "India",
  countryCode: "IN",
  languages: ["hindi"],
  tags: ["retro"],
  format: "mp3",
  codecLabel: "MP3",
  bitrate: 128,
  votes: 1,
  clicks: 1,
  lastCheckedAt: "2026-11-20T00:00:00Z",
  availability: { status: "available" },
};

test("search: / opens it, Enter plays the best match, a book opens at its place, Escape closes", async ({ page }) => {
  await stubYouTube(page);
  await home(page);
  await page.keyboard.press("/");
  await expect(finder(page)).toBeVisible();
  await expect(findBox(page)).toBeFocused();
  await expect(finder(page).getByRole("status")).toHaveText("Type at least two letters.");

  await findBox(page).fill("pehla");
  const songs = finder(page).getByRole("region", { name: "Songs" });
  await expect(songs.getByRole("button")).toHaveCount(2);
  await expect(songs.getByRole("button").first()).toContainText("Pehla Nasha");
  await page.keyboard.press("Enter");
  await expect(finder(page)).toBeHidden();
  await expect(page.getByTestId("now-playing")).toHaveAttribute("aria-label", "Now playing: Pehla Nasha", { timeout: 30_000 });

  await page.getByRole("button", { name: "Search XPLOR9" }).click();
  await findBox(page).fill("stevenson");
  await finder(page).getByRole("region", { name: "Books" }).getByRole("button", { name: /Treasure Island/ }).click();
  await expect(page.locator('iframe[title="Reading Room"]')).toHaveAttribute("src", "/reading/treasure-island/read");

  await page.getByRole("button", { name: "Search XPLOR9" }).click();
  await findBox(page).fill("zzzz");
  await expect(finder(page).getByRole("status")).toHaveText("Nothing here matches “zzzz”.");
  await page.keyboard.press("Escape");
  await expect(finder(page)).toBeHidden();
});

test("search hands off to Radio (any language) and to YouTube in Video", async ({ page }) => {
  const radioQueries: string[] = [];
  await page.route("**/api/radio/stations?*", (r) => {
    radioQueries.push(r.request().url());
    return r.fulfill({ json: { stations: [STATION], offset: 0, limit: 30, hasMore: false } });
  });
  await page.route("**/api/radio/facets/**", (r) => r.fulfill({ json: { facets: [] } }));
  await page.route("**/api/video/search?*", (r) =>
    r.fulfill({ json: { results: [{ videoId: "dQw4w9WgXcQ", title: "Evergreen songs, a stand-in result", channelTitle: "Test channel", publishedAt: null, thumbnail: null }], nextPageToken: null } }),
  );
  await page.addInitScript(() => localStorage.setItem("xplor9.radio.prefs", JSON.stringify({ view: "stations", scope: "IN", language: "kannada", tag: null })));
  await home(page);

  await page.keyboard.press("/");
  await findBox(page).fill("evergreen");
  await finder(page).getByRole("button", { name: /Search radio stations for “evergreen”/ }).click();
  await expect(section(page, "radio").getByRole("region", { name: "Stations" }).getByRole("button", { name: "Play Evergreen Melodies FM" })).toBeVisible({ timeout: 30_000 });
  await expect(section(page, "radio").getByPlaceholder(/Search stations/)).toHaveValue("evergreen");
  expect(radioQueries.at(-1)).not.toContain("language="); // the old Kannada filter was cleared

  await page.keyboard.press("/");
  await findBox(page).fill("evergreen");
  await finder(page).getByRole("button", { name: /Search YouTube for “evergreen”/ }).click();
  await expect(section(page, "video").getByText("Evergreen songs, a stand-in result")).toBeVisible({ timeout: 30_000 });
});

test("search finds this browser's own stations, videos and playlists", async ({ page }) => {
  await page.addInitScript((station) => {
    localStorage.setItem("xplor9.radio.favourites", JSON.stringify([station]));
    localStorage.setItem(
      "xplor9.video.history",
      JSON.stringify([{ key: "dQw4w9WgXcQ", title: "Monsoon evening jam", by: "Test channel", source: { provider: "youtube", videoId: "dQw4w9WgXcQ" } }]),
    );
  }, STATION);
  await home(page);
  await page.keyboard.press("/");
  await findBox(page).fill("evergreen");
  await expect(finder(page).getByRole("region", { name: "Your stations" })).toContainText("Evergreen Melodies FM");
  await findBox(page).fill("monsoon");
  await expect(finder(page).getByRole("region", { name: "Your videos" })).toContainText("Monsoon evening jam");
});
