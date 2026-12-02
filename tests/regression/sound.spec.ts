import { expect, test, type Page } from "@playwright/test";

/**
 * Sound in the hub: nothing plays (no audio context) before the visitor's first click, which starts
 * it; volume and mute are remembered; and the radio follows the overall volume (master × music)
 * without changing its own setting.
 */

const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /audio|sound/i.test(m.text())) errors.push(m.text());
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __audio: { contexts: AudioContext[]; volumes: number[] } };
    w.__audio = { contexts: [], volumes: [] };
    const Original = window.AudioContext;
    if (Original)
      window.AudioContext = class extends Original {
        constructor(...args: ConstructorParameters<typeof AudioContext>) {
          super(...args);
          w.__audio.contexts.push(this);
        }
      };
    const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume")!;
    Object.defineProperty(HTMLMediaElement.prototype, "volume", {
      configurable: true,
      get() {
        return desc.get!.call(this);
      },
      set(v: number) {
        w.__audio.volumes.push(v);
        desc.set!.call(this, v);
      },
    });
  });
});
test.afterEach(() => expect(errors).toEqual([]));

const audio = (page: Page) =>
  page.evaluate(() => {
    const a = (window as unknown as { __audio: { contexts: AudioContext[]; volumes: number[] } }).__audio;
    return { contexts: a.contexts.length, states: a.contexts.map((c) => c.state), lastVolume: a.volumes.at(-1) ?? null };
  });
const hasWebAudio = (page: Page) => page.evaluate(() => "AudioContext" in window || "webkitAudioContext" in window);

test("silent until the first click; the first click starts sound", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html[data-hub-ready]")).toHaveCount(1);
  await page.waitForTimeout(500);
  expect((await audio(page)).contexts).toBe(0);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Games" }).click();
  test.skip(!(await hasWebAudio(page)), "no Web Audio in this browser");
  await expect.poll(async () => (await audio(page)).states.at(-1)).toBe("running");
});

test("muted: a click makes no sound at all", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("xplor9.sound.prefs", JSON.stringify({ soundOn: false })));
  await page.goto("/");
  await expect(page.locator("html[data-hub-ready]")).toHaveCount(1);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Games" }).click();
  await page.waitForTimeout(500);
  expect((await audio(page)).contexts).toBe(0);
});

test("the player's volume and mute are remembered", async ({ page }) => {
  await page.goto("/?open=control");
  const sound = page.locator("[data-app=\"control\"]");
  await sound.getByRole("slider", { name: "Volume" }).fill("40");
  await sound.getByRole("checkbox", { name: "Mute" }).check();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("xplor9.sound.prefs")!));
  expect(saved).toMatchObject({ master: 0.4, soundOn: false });
  await page.reload();
  await expect(page.locator("[data-app=\"control\"]").getByRole("checkbox", { name: "Mute" })).toBeChecked();
  await expect(page.locator("[data-app=\"control\"]").getByRole("slider", { name: "Volume" })).toHaveValue("40");
});

test("the radio follows overall × music volume without changing its own setting", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("xplor9.sound.prefs", JSON.stringify({ soundOn: true, master: 0.5, music: 0.5 })));
  await page.goto("/radio");
  await expect(page.locator('[data-app="radio"]')).toBeVisible();
  // The radio element's volume = the player's own volume (default 0.8) × master 0.5 × music 0.5.
  await expect.poll(async () => (await audio(page)).lastVolume).toBeCloseTo(0.8 * 0.25, 5);
  expect(await page.evaluate(() => localStorage.getItem("xplor9.playbackPrefs"))).toBeNull(); // own setting untouched
});
