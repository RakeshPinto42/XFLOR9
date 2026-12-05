import { describe, expect, it } from "vitest";
import { bookmarkPoint, isOnPage } from "./places";

const page = "epubcfi(/6/4!/4/2,/1:0,/9:20)"; // a page: from /4/2/1:0 to /4/2/9:20 in section 2

describe("places in imported books", () => {
  it("bookmarks the start of an EPUB page and a PDF page as is", () => {
    expect(bookmarkPoint(page)).toBe("epubcfi(/6/4!/4/2/1:0)");
    expect(bookmarkPoint("pdf:page=7")).toBe("pdf:page=7");
  });

  it("finds a bookmark on the page shown, and not elsewhere", () => {
    expect(isOnPage(bookmarkPoint(page), page)).toBe(true);
    expect(isOnPage("epubcfi(/6/4!/4/2/5:3)", page)).toBe(true);
    expect(isOnPage("epubcfi(/6/6!/4/2/1:0)", page)).toBe(false);
    expect(isOnPage("pdf:page=7", "pdf:page=7")).toBe(true);
    expect(isOnPage("pdf:page=7", "pdf:page=8")).toBe(false);
    expect(isOnPage("pdf:page=7", page)).toBe(false);
  });
});
