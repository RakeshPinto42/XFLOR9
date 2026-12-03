import { describe, expect, it } from "vitest";
import { embedUrl } from "./catalogue";
import { readPlayerMessage, readPlayerTime } from "./playerMessages";

describe("YouTube player messages", () => {
  it("reads ready, state changes (both forms) and errors", () => {
    expect(readPlayerMessage('{"event":"onReady","info":null}')).toEqual({ type: "ready" });
    expect(readPlayerMessage({ event: "onStateChange", info: 1 })).toEqual({ type: "state", state: "playing" });
    expect(readPlayerMessage('{"event":"infoDelivery","info":{"playerState":0,"currentTime":12}}')).toEqual({ type: "state", state: "ended" });
    expect(readPlayerMessage('{"event":"onError","info":150}')).toEqual({ type: "error", code: 150 });
  });
  it("ignores anything else: other events, junk, unknown states, huge strings", () => {
    expect(readPlayerMessage('{"event":"infoDelivery","info":{"currentTime":3}}')).toBeNull();
    expect(readPlayerMessage('{"event":"onStateChange","info":42}')).toBeNull();
    expect(readPlayerMessage("not json")).toBeNull();
    expect(readPlayerMessage(null)).toBeNull();
    expect(readPlayerMessage({ event: "onError", info: "150" })).toBeNull();
    expect(readPlayerMessage("x".repeat(200_000))).toBeNull();
  });
});

describe("player position reports", () => {
  it("reads current time and duration from infoDelivery", async () => {
    const { readPlayerTime } = await import("./playerMessages");
    expect(readPlayerTime(JSON.stringify({ event: "infoDelivery", info: { currentTime: 12.5, duration: 200 } }))).toEqual({ current: 12.5, duration: 200 });
    expect(readPlayerTime({ event: "infoDelivery", info: { currentTime: 3 } })).toEqual({ current: 3 });
  });
  it("ignores anything else", async () => {
    const { readPlayerTime } = await import("./playerMessages");
    expect(readPlayerTime(JSON.stringify({ event: "onReady" }))).toBeNull();
    expect(readPlayerTime({ event: "infoDelivery", info: { currentTime: -1, duration: Number.NaN } })).toBeNull();
    expect(readPlayerTime({ event: "infoDelivery", info: { currentTime: "5" } })).toBeNull();
    expect(readPlayerTime("not json")).toBeNull();
  });
});

describe("readPlayerTime", () => {
  it("reads the position, the length and, in a series, the episode", () => {
    expect(readPlayerTime(JSON.stringify({ event: "infoDelivery", info: { currentTime: 12.5, duration: 1800, playlistIndex: 3 } }))).toEqual({ current: 12.5, duration: 1800, index: 3 });
  });
  it("ignores an episode number that isn't a whole, sensible number", () => {
    expect(readPlayerTime(JSON.stringify({ event: "infoDelivery", info: { currentTime: 5, playlistIndex: 1.5 } }))).toEqual({ current: 5 });
    expect(readPlayerTime(JSON.stringify({ event: "infoDelivery", info: { playlistIndex: -1 } }))).toBeNull();
  });
});

describe("embedUrl start time", () => {
  const origin = "https://xplor9.test";
  it("starts a single video at the saved second", () => {
    expect(new URL(embedUrl({ provider: "youtube", videoId: "abc" }, origin, { autoplay: true, start: 597.8 })).searchParams.get("start")).toBe("597");
  });
  it("leaves a series to the player's own commands (start is documented for single videos only)", () => {
    const url = new URL(embedUrl({ provider: "youtube-playlist", playlistId: "PL1" }, origin, { autoplay: true, start: 597 }));
    expect(url.searchParams.get("start")).toBeNull();
    expect(url.searchParams.get("list")).toBe("PL1");
  });
  it("adds nothing when starting from the beginning", () => {
    expect(new URL(embedUrl({ provider: "youtube", videoId: "abc" }, origin, { autoplay: true })).searchParams.has("start")).toBe(false);
  });
});
