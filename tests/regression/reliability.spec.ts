import { expect, test, type Page, type Route } from "@playwright/test";
import { canPlayAudio } from "./support/media";

/**
 * P1 Reliability: a section that fails stays inside its frame and the rest of the site carries on;
 * a section whose code couldn't download recovers after a reload; a dropped radio stream reconnects
 * by itself.
 */

const pageErrors: string[] = [];
test.beforeEach(({ page }) => {
  pageErrors.length = 0;
  page.on("pageerror", (e) => pageErrors.push(e.message));
});

const win = (page: Page, app: string) => page.locator(`[data-app="${app}"]`);
const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function hub(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html[data-hub-ready]")).toHaveCount(1);
}

/** Serves Notepad with a bug: it throws while drawing, as a real fault inside an app would. */
async function breakNotepad(page: Page) {
  await page.route("**/_next/static/chunks/*.js", async (route: Route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (!body.includes("Saved in this browser")) return route.fulfill({ response: res, body });
    const broken = body.replace(/(["'])Saved in this browser\1/, '(() => { throw new Error("Notepad test fault"); })()');
    return route.fulfill({ response: res, body: broken });
  });
}

/** Makes Notepad's code fail to download, as on a dropped connection. */
async function cutNotepadDownload(page: Page) {
  await page.route("**/_next/static/chunks/*.js", async (route: Route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (body.includes("Saved in this browser")) return route.abort("connectionreset");
    return route.fulfill({ response: res, body });
  });
}

test("a failing section stays in its frame: the rest of the site carries on, and it can be closed", async ({ page }) => {
  await breakNotepad(page);
  await hub(page);
  await page.getByRole("link", { name: "Notes" }).click();
  const crashed = win(page, "notepad").getByTestId("app-crashed");
  await expect(crashed).toBeVisible({ timeout: 15_000 });
  await expect(crashed).toContainText("Notepad has stopped working");
  // Everything else still works.
  await nav(page).getByRole("link", { name: "Games" }).click();
  await win(page, "games").getByRole("button", { name: "Play Saanp" }).click();
  await expect(win(page, "saanp")).toBeVisible();
  await page.getByRole("link", { name: "Notes" }).click();
  await win(page, "notepad").getByRole("button", { name: "Close", exact: true }).click();
  await expect(win(page, "notepad")).toHaveCount(0);
  await expect(page.locator(".hub-home")).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("a section whose code couldn't download says so; after a reload it works", async ({ page }) => {
  await cutNotepadDownload(page);
  await hub(page);
  await page.getByRole("link", { name: "Notes" }).click();
  await expect(win(page, "notepad").getByTestId("app-crashed")).toContainText("couldn't be loaded", { timeout: 15_000 });
  await page.unroute("**/_next/static/chunks/*.js");
  await page.reload(); // the address keeps the section open
  await expect(win(page, "notepad").locator("#notepad-text")).toBeAttached({ timeout: 15_000 });
  await expect(win(page, "notepad").getByTestId("app-crashed")).toHaveCount(0);
});

test("a radio stream that drops reconnects by itself", async ({ page }) => {
  const station = {
    id: "00000001-0000-4000-8000-000000000001",
    name: "Reconnect FM",
    streamUrl: "https://stream1.radio.test/live",
    homepage: null,
    favicon: null,
    country: "India",
    countryCode: "IN",
    languages: ["hindi"],
    tags: [],
    format: "mp3",
    codecLabel: "MP3",
    bitrate: 128,
    votes: 1,
    clicks: 1,
    lastCheckedAt: "2026-11-20T00:00:00Z",
    availability: { status: "available" },
  };
  await page.route("**/api/radio/stations?*", (r) => r.fulfill({ json: { stations: [station], offset: 0, limit: 30, hasMore: false } }));
  await page.route("**/api/radio/facets/**", (r) => r.fulfill({ json: { facets: [] } }));
  await page.route("**/api/radio/stations/*/click", (r) => r.fulfill({ status: 204, body: "" }));
  // The first connection carries a second of sound, then the broadcaster drops it (the stream
  // ends); the next connection carries a minute.
  const rate = 8000;
  const tone = (seconds: number) => {
  const n = rate * seconds;
  const wav = Buffer.alloc(44 + n * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + n * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(n * 2, 40);
  return wav;
  };
  let requests = 0;
  await page.route("https://stream1.radio.test/**", (route) => route.fulfill({ status: 200, contentType: "audio/wav", body: tone(++requests === 1 ? 1 : 60) }));

  await hub(page, "/?open=radio");
  test.skip(!(await canPlayAudio(page)), "this browser build can't play audio (Playwright WebKit on Windows)");
  await page.locator(".rt-table").getByRole("button", { name: "Play Reconnect FM" }).click();
  await expect(page.getByRole("region", { name: "Radio tuner" })).toContainText(/Reconnecting/, { timeout: 10_000 });
  await expect(page.locator(".rt-lamp")).toHaveAttribute("data-on", "true", { timeout: 15_000 });
  expect(requests).toBeGreaterThanOrEqual(2);
});
