import { describe, expect, it } from "vitest";
import { findInText, MAX_HITS_PER_PAGE, tidy } from "./findInText";

describe("findInText", () => {
  it("finds every match regardless of case and keeps the page's own capitals", () => {
    const hits = findInText("The Old Buccaneer met another buccaneer.", "BUCCANEER");
    expect(hits.map((h) => h.match)).toEqual(["Buccaneer", "buccaneer"]);
    expect(hits[0].pre).toBe("The Old ");
    expect(hits[0].post).toBe(" met another buccaneer.");
  });

  it("tidies whitespace and control characters into one line", () => {
    expect(tidy("a\n\n b\u0007c")).toBe("a b c");
    expect(findInText("first\nline", "first line")).toHaveLength(1);
  });

  it("marks cut-off context and caps matches per page", () => {
    const long = `${"x".repeat(80)} needle ${"y".repeat(80)}`;
    const [hit] = findInText(long, "needle");
    expect(hit.pre.startsWith("…")).toBe(true);
    expect(hit.post.endsWith("…")).toBe(true);
    expect(findInText("ab ".repeat(100), "ab")).toHaveLength(MAX_HITS_PER_PAGE);
  });

  it("ignores queries shorter than two characters", () => {
    expect(findInText("a a a", "a")).toEqual([]);
  });
});
