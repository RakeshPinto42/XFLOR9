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
