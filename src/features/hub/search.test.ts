import { describe, expect, it } from "vitest";
import { normalise, PER_GROUP, score, search, type SearchItem } from "./search";

const song = (id: string, title: string, detail = "", also = ""): SearchItem => ({ kind: "song", id, title, detail, also });

describe("normalise", () => {
  it("ignores case, accents and punctuation", () => {
    expect(normalise("Ae Ajnabi!")).toBe("ae ajnabi");
    expect(normalise("Café  —  Déjà")).toBe("cafe deja");
  });
  it("keeps Indian scripts", () => {
    expect(normalise("तहरीर")).not.toBe("");
  });
});

describe("score", () => {
  const item = song("a", "Pehla Nasha", "Jo Jeeta Wohi Sikandar, 1992", "Udit Narayan Sadhana Sargam");

  it("needs at least two characters", () => {
    expect(score(item, "p")).toBe(0);
  });
  it("needs every word somewhere", () => {
    expect(score(item, "pehla udit")).toBeGreaterThan(0);
    expect(score(item, "pehla kumar")).toBe(0);
  });
  it("ranks the start of the title over a word in it over the details", () => {
    expect(score(item, "pehla")).toBe(4);
    expect(score(item, "nasha")).toBe(3);
    expect(score(item, "nasha pehla")).toBe(2);
    expect(score(item, "sikandar")).toBe(1);
  });
});

describe("search", () => {
  it("groups by kind in a fixed order, best first", () => {
    const items: SearchItem[] = [
      { kind: "book", id: "b", title: "Tales of the Punjab", detail: "Flora Annie Steel" },
      song("s1", "Punjabi Medley", "", ""),
      song("s2", "Old Song", "Punjab folk"),
    ];
    const groups = search(items, "punjab");
    expect(groups.map((g) => g.kind)).toEqual(["song", "book"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["s1", "s2"]);
  });

  it("limits each group", () => {
    const many = Array.from({ length: 12 }, (_, i) => song(`s${i}`, `Song ${i}`));
    expect(search(many, "song")[0].items).toHaveLength(PER_GROUP);
  });

  it("finds nothing for a too-short query", () => {
    expect(search([song("a", "Aa")], "a")).toEqual([]);
  });
});
