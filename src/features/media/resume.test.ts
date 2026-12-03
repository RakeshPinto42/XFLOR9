import { describe, expect, it } from "vitest";
import { clockTime, MAX_POINTS, parseResume, recordPosition, resumeFrom, resumeKey, type Position, type ResumePoint } from "./resume";

const pos = (over: Partial<Position> = {}): Position => ({ key: "yt:abc", ref: "p1", title: "Tehreer", by: "Story Hour", at: 600, index: null, duration: 1800, ...over });

describe("resumeKey", () => {
  it("names YouTube videos and series; the Internet Archive can't report a position", () => {
    expect(resumeKey({ provider: "youtube", videoId: "abc" })).toBe("yt:abc");
    expect(resumeKey({ provider: "youtube-playlist", playlistId: "PL1" })).toBe("ytlist:PL1");
    expect(resumeKey({ provider: "archive", identifier: "film" })).toBeNull();
  });
});

describe("recordPosition", () => {
  it("remembers a long video part-way through, newest first", () => {
    const list = recordPosition([], pos(), 1);
    expect(list).toEqual([{ ...pos(), updatedAt: 1 }]);
    const two = recordPosition(list, pos({ key: "yt:def", ref: "p2" }), 2);
    expect(two.map((p) => p.key)).toEqual(["yt:def", "yt:abc"]);
  });

  it("ignores short videos and glances at the start", () => {
    expect(recordPosition([], pos({ duration: 200 }), 1)).toEqual([]);
    expect(recordPosition([], pos({ at: 10 }), 1)).toEqual([]);
  });

  it("forgets a single video once it is finished", () => {
    const list = recordPosition([], pos(), 1);
    expect(recordPosition(list, pos({ at: 1790 }), 2)).toEqual([]);
  });

  it("a series moves on to the next episode, even at its first seconds", () => {
    const list = recordPosition([], pos({ key: "ytlist:PL1", index: 2, at: 900 }), 1);
    const next = recordPosition(list, pos({ key: "ytlist:PL1", index: 3, at: 5 }), 2);
    expect(next[0]).toMatchObject({ index: 3, at: 5 });
    // ...and a finished episode isn't the end of the series.
    expect(recordPosition(list, pos({ key: "ytlist:PL1", index: 2, at: 1790 }), 3)[0]).toMatchObject({ index: 2, at: 1790 });
  });

  it("keeps at most MAX_POINTS", () => {
    let list: readonly ResumePoint[] = [];
    for (let i = 0; i < MAX_POINTS + 5; i++) list = recordPosition(list, pos({ key: `yt:v${i}` }), i);
    expect(list).toHaveLength(MAX_POINTS);
    expect(list[0].key).toBe(`yt:v${MAX_POINTS + 4}`);
  });
});

describe("resumeFrom", () => {
  it("starts a little before the saved spot", () => {
    const list = recordPosition([], pos({ at: 600.7 }), 1);
    expect(resumeFrom(list, "yt:abc")).toEqual({ at: 597, index: null });
    expect(resumeFrom(list, "yt:zzz")).toBeNull();
    expect(resumeFrom(list, null)).toBeNull();
  });
});

describe("clockTime", () => {
  it("writes minutes and seconds, and hours when needed", () => {
    expect(clockTime(754)).toBe("12:34");
    expect(clockTime(3723)).toBe("1:02:03");
  });
});

describe("parseResume", () => {
  it("keeps valid points and drops anything malformed", () => {
    const good = { ...pos(), updatedAt: 5 };
    expect(parseResume([good, { ...good, key: "javascript:alert(1)" }, { ...good, key: "yt:x", at: -1 }, { ...good, key: "yt:y", index: 1.5 }, "junk", null])).toEqual([good]);
    expect(parseResume("not a list")).toEqual([]);
  });
});
