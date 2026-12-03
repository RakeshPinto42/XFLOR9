import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * P4 Pick up where you left off: a long YouTube video or series remembers where it was stopped,
 * starts there next time (a single video by its start time, a series by moving to the episode
 * and seeking), says so with a "Start over" choice, and is listed under Continue watching in
 * Video, TV and on the home page. YouTube is a stand-in that reports positions and logs the
 * commands the site sends it; nothing leaves the machine.
 */

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors, "uncaught page errors").toEqual([]));

const section = (page: Page, app: string) => page.locator(`[data-app="${app}"]`);

/**
 * The stand-in player: reports ready, playing, and a position (10:00 of 30:00, or the start time
 * it was given + 5 s); obeys playVideoAt by reporting that episode. Every command it receives is
 * echoed to the page as {event: "stub-log"} so the test can read them.
 */
async function stubYouTube(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __stub: { func: string; args: unknown[] }[] };
    w.__stub = [];
    addEventListener("message", (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.event === "stub-log") w.__stub.push({ func: m.func, args: m.args });
      } catch {}
    });
  });
  await page.route("https://www.youtube-nocookie.com/embed/**", (route: Route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<body style="margin:0;background:#123;color:#fff">stand-in<script>
        const start = Number(new URLSearchParams(location.search).get("start") || 0);
        const series = location.pathname.endsWith("/videoseries");
        let index = 0, started = false;
        const send = (o) => parent.postMessage(JSON.stringify(o), "*");
        const report = (t) => send({ event: "infoDelivery", info: { currentTime: t, duration: 1800, ...(series ? { playlistIndex: index } : {}) } });
        addEventListener("message", (e) => {
          let m; try { m = JSON.parse(e.data); } catch { return; }
          if (m.event === "listening" && !started) {
            started = true;
            send({ event: "onReady" }); send({ event: "onStateChange", info: 1 });
            report(start ? start + 5 : 600);
          }
          if (m.event === "command" && m.func !== "addEventListener") {
            send({ event: "stub-log", func: m.func, args: m.args });
            if (m.func === "playVideoAt") { index = m.args[0]; report(0.5); }
          }
        });
      </script></body>`,
    }),
  );
}
const stubLog = (page: Page) => page.evaluate(() => (window as unknown as { __stub: { func: string; args: unknown[] }[] }).__stub);
const saved = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "[]"), key);

test("Video: a long video is remembered, picks up where it stopped, and can start over", async ({ page }) => {
  await stubYouTube(page);
  await page.goto("/?open=video");
  const video = section(page, "video");
  await video.getByLabel("Address").fill("https://youtu.be/dQw4w9WgXcQ");
  await video.locator("form").filter({ has: page.getByLabel("Address") }).getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => saved(page, "xplor9.video.resume")).toEqual([expect.objectContaining({ key: "yt:dQw4w9WgXcQ", at: 600, duration: 1800, index: null })]);
  await expect(video.locator(".mx-resumed")).toHaveCount(0); // it started from the beginning

  await page.reload();
  await video.getByRole("tab", { name: /Continue watching/ }).click();
  await expect(video.getByText("Stopped at 10:00")).toBeVisible();
  await video.getByRole("button", { name: /^Watch/ }).first().click();
  await expect(video.getByTestId("embed-player")).toHaveAttribute("src", /[?&]start=597(&|$)/);
  await expect(video.locator(".mx-resumed")).toContainText("Picked up at 9:57.");

  await video.getByRole("button", { name: "Start over" }).click();
  await expect(video.getByTestId("embed-player")).not.toHaveAttribute("src", /start=/);
  await expect(video.locator(".mx-resumed")).toHaveCount(0);
});

test("TV: a series picks up at its episode and time, and shows under Continue watching", async ({ page }) => {
  await stubYouTube(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "xplor9.tv.resume",
      JSON.stringify([{ key: "ytlist:PLqtVCj5iilH7rvXx2pTXDuv4Dbbkf6aW-", ref: "tehreer", title: "Tehreer: Munshi Premchand Ki", by: "Story Hour", at: 700, index: 2, duration: 1500, updatedAt: 1 }]),
    ),
  );
  await page.goto("/?open=tv");
  const tv = section(page, "tv");
  const list = tv.getByRole("region", { name: "Continue watching" });
  await expect(list).toContainText("Episode 3, 11:40");
  await list.getByRole("button", { name: /Tehreer/ }).click();

  await expect(tv.locator(".mx-resumed")).toContainText("Picked up at episode 3, 11:37.");
  // Two documented steps: move to the episode once ready, then seek once it plays.
  await expect.poll(() => stubLog(page)).toEqual(expect.arrayContaining([{ func: "playVideoAt", args: [2] }, { func: "seekTo", args: [697, true] }]));
  const log = await stubLog(page);
  expect(log.findIndex((c) => c.func === "playVideoAt")).toBeLessThan(log.findIndex((c) => c.func === "seekTo"));
  await expect(tv.getByTestId("embed-player")).not.toHaveAttribute("src", /start=/); // not used for a series
});

test("home: a part-watched video is offered under Pick up where you left off", async ({ page }) => {
  await stubYouTube(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "xplor9.video.resume",
      JSON.stringify([{ key: "yt:dQw4w9WgXcQ", ref: "dQw4w9WgXcQ", title: "Monsoon evening jam", by: "Test channel", at: 1254, index: null, duration: 1800, updatedAt: 1 }]),
    ),
  );
  await page.goto("/");
  const row = page.getByRole("region", { name: "Pick up where you left off" });
  await expect(row.getByRole("button", { name: "Continue watching Monsoon evening jam" })).toContainText("Video, from 20:54");
  await row.getByRole("button", { name: "Continue watching Monsoon evening jam" }).click();
  await expect(section(page, "video").getByTestId("embed-player")).toHaveAttribute("src", /[?&]start=1251(&|$)/);
});
