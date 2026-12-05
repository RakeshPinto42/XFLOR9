import { describe, expect, it } from "vitest";
import { mainOriginFor, readerOriginFor } from "./origins";
import { PROTOCOL, SEARCH_LIMITS, isFrom, parseHostMessage, parseReaderMessage } from "./protocol";

const id = "0b5f6c2e-1234-4abc-9def-123456789abc";
const open = (over: Record<string, unknown> = {}) => ({
  protocol: PROTOCOL,
  type: "open",
  requestId: id,
  format: "epub",
  name: "My book.epub",
  bytes: new ArrayBuffer(16),
  position: null,
  settings: { theme: "light", fontScale: 100 },
  ...over,
});

describe("parseHostMessage", () => {
  it("accepts valid open, nav and settings messages", () => {
    expect(parseHostMessage(open())).not.toBeNull();
    expect(parseHostMessage(open({ format: "pdf", position: "pdf:page=12" }))).not.toBeNull();
    expect(parseHostMessage({ protocol: PROTOCOL, type: "settings", requestId: id, settings: { theme: "dark", fontScale: 120 } })).not.toBeNull();
    expect(parseHostMessage({ protocol: PROTOCOL, type: "nav", requestId: id, action: "next" })).not.toBeNull();
  });

  it.each([
    ["wrong protocol", open({ protocol: "x" })],
    ["unknown type", { protocol: PROTOCOL, type: "eval", requestId: id, code: "alert(1)" }],
    ["extra field", open({ html: "<script>" })],
    ["bytes not an ArrayBuffer", open({ bytes: "AAAA" })],
    ["empty file", open({ bytes: new ArrayBuffer(0) })],
    ["unsupported format", open({ format: "html" })],
    ["bad position", open({ position: "javascript:alert(1)" })],
    ["control characters in name", open({ name: "a\u0000b" })],
    ["bad request id", open({ requestId: "<x>" })],
    ["unsupported format html", open({ format: "html" })],
    ["PDF position for an EPUB", open({ position: "pdf:page=3" })],
    ["CFI position for a PDF", open({ format: "pdf", position: "epubcfi(/6/4!/4)" })],
    ["page beyond the limit", open({ format: "pdf", position: "pdf:page=999999" })],
    ["missing settings", open({ settings: undefined })],
    ["bad theme", open({ settings: { theme: "neon", fontScale: 100 } })],
    ["text size out of range", open({ settings: { theme: "light", fontScale: 900 } })],
    ["settings with extra fields", open({ settings: { theme: "light", fontScale: 100, css: "x" } })],
    ["settings message with bad values", { protocol: PROTOCOL, type: "settings", requestId: id, settings: { theme: "dark", fontScale: 85.5 } }],
    ["bad nav action", { protocol: PROTOCOL, type: "nav", requestId: id, action: "eval" }],
    ["not an object", "open"],
  ])("rejects %s", (_, msg) => expect(parseHostMessage(msg)).toBeNull());

  it("rejects files above the size limit", () => {
    expect(parseHostMessage(open({ bytes: new ArrayBuffer(32) }), 16)).toBeNull();
  });
});

describe("parseReaderMessage", () => {
  it("accepts valid messages", () => {
    expect(parseReaderMessage({ protocol: PROTOCOL, type: "ready" })).not.toBeNull();
    expect(parseReaderMessage({ protocol: PROTOCOL, type: "opened", requestId: id, title: "T", sections: 3 })).not.toBeNull();
    expect(
      parseReaderMessage({ protocol: PROTOCOL, type: "relocated", requestId: id, fraction: 0.4, position: "epubcfi(/6/4!/4/2/1:0)", chapter: null }),
    ).not.toBeNull();
    expect(parseReaderMessage({ protocol: PROTOCOL, type: "error", requestId: id, code: "entry-too-large" })).not.toBeNull();
    expect(parseReaderMessage({ protocol: PROTOCOL, type: "relocated", requestId: id, fraction: 0.5, position: "pdf:page=4", chapter: null })).not.toBeNull();
  });

  it.each([
    ["error with free text", { protocol: PROTOCOL, type: "error", requestId: id, code: "entry-too-large", message: "<img onerror>" }],
    ["unknown error code", { protocol: PROTOCOL, type: "error", requestId: id, code: "pwned" }],
    ["fraction out of range", { protocol: PROTOCOL, type: "relocated", requestId: id, fraction: 2, position: "epubcfi(/6/4!/4)", chapter: null }],
    ["non-CFI position", { protocol: PROTOCOL, type: "relocated", requestId: id, fraction: 0.1, position: "/etc/passwd", chapter: null }],
    ["huge title", { protocol: PROTOCOL, type: "opened", requestId: id, title: "x".repeat(500), sections: 1 }],
    ["ready with extra data", { protocol: PROTOCOL, type: "ready", extra: 1 }],
  ])("rejects %s", (_, msg) => expect(parseReaderMessage(msg)).toBeNull());
});

describe("isFrom", () => {
  const win = {};
  it("requires the exact origin and the exact source window", () => {
    expect(isFrom({ origin: "http://127.0.0.1:3009", source: win as MessageEventSource }, "http://127.0.0.1:3009", win)).toBe(true);
    expect(isFrom({ origin: "http://evil.test", source: win as MessageEventSource }, "http://127.0.0.1:3009", win)).toBe(false);
    expect(isFrom({ origin: "http://127.0.0.1:3009", source: {} as MessageEventSource }, "http://127.0.0.1:3009", win)).toBe(false);
  });
  it("never accepts wildcard or null origins", () => {
    expect(isFrom({ origin: "*", source: win as MessageEventSource }, "*", win)).toBe(false);
    expect(isFrom({ origin: "null", source: win as MessageEventSource }, "null", win)).toBe(false);
    expect(isFrom({ origin: "x", source: win as MessageEventSource }, null, win)).toBe(false);
  });
});

describe("origins", () => {
  const loc = (hostname: string, port = "3009") => ({ protocol: "http:", hostname, port });
  it("pairs localhost with 127.0.0.1 for local development", () => {
    expect(readerOriginFor(loc("localhost"), null, null)).toBe("http://127.0.0.1:3009");
    expect(mainOriginFor(loc("127.0.0.1"), null, null)).toBe("http://localhost:3009");
  });
  it("fails closed in production without configuration", () => {
    expect(readerOriginFor(loc("xplor9.example", ""), null, null)).toBeNull();
    expect(mainOriginFor(loc("reader.xplor9.example", ""), null, null)).toBeNull();
  });
  it("uses configured origins and refuses identical ones", () => {
    expect(readerOriginFor(loc("xplor9.example", ""), "https://reader.xplor9.example", "https://xplor9.example")).toBe("https://reader.xplor9.example");
    expect(readerOriginFor(loc("xplor9.example", ""), "https://xplor9.example", "https://xplor9.example")).toBeNull();
    expect(mainOriginFor({ protocol: "https:", hostname: "reader.xplor9.example", port: "" }, "https://xplor9.example", "https://reader.xplor9.example")).toBe(
      "https://xplor9.example",
    );
    // The reader page refuses to run on any origin other than the configured reader origin
    expect(mainOriginFor({ protocol: "https:", hostname: "xplor9.example", port: "" }, "https://xplor9.example", "https://reader.xplor9.example")).toBeNull();
  });
});

describe("goto and search (P7)", () => {
  const sid = "9a8b7c6d-1234-4abc-9def-123456789abc";
  const base = { protocol: PROTOCOL, requestId: id };
  const hit = (over: Record<string, unknown> = {}) => ({ position: "pdf:page=3", pre: "the old ", match: "buccaneer", post: " came", ...over });
  const results = (over: Record<string, unknown> = {}) => ({ ...base, type: "search-results", searchId: sid, chapter: "Page 3 of 10", hits: [hit()], ...over });

  it("accepts a go-to with a valid position only", () => {
    expect(parseHostMessage({ ...base, type: "goto", position: "epubcfi(/6/4!/4/2/1:0)" })).not.toBeNull();
    expect(parseHostMessage({ ...base, type: "goto", position: "pdf:page=7" })).not.toBeNull();
    expect(parseHostMessage({ ...base, type: "goto", position: "javascript:alert(1)" })).toBeNull();
    expect(parseHostMessage({ ...base, type: "goto", position: "pdf:page=7", extra: 1 })).toBeNull();
  });

  it("accepts a search of 2 to 100 characters, and a stop", () => {
    expect(parseHostMessage({ ...base, type: "search", searchId: sid, query: "buccaneer" })).not.toBeNull();
    expect(parseHostMessage({ ...base, type: "search", searchId: sid, query: " a " })).toBeNull();
    expect(parseHostMessage({ ...base, type: "search", searchId: sid, query: "x".repeat(SEARCH_LIMITS.maxQuery + 1) })).toBeNull();
    expect(parseHostMessage({ ...base, type: "search", searchId: "short", query: "buccaneer" })).toBeNull();
    expect(parseHostMessage({ ...base, type: "search-stop", searchId: sid })).not.toBeNull();
  });

  it("accepts results only as short plain text with valid positions", () => {
    expect(parseReaderMessage(results())).not.toBeNull();
    expect(parseReaderMessage(results({ hits: [hit({ position: "file:///etc/passwd" })] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: [hit({ pre: "x".repeat(SEARCH_LIMITS.maxContext + 1) })] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: [hit({ match: "" })] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: [hit({ post: "bad\u0007bell" })] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: [{ ...hit(), html: "<b>x</b>" }] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: [] }))).toBeNull();
    expect(parseReaderMessage(results({ hits: Array.from({ length: SEARCH_LIMITS.hitsPerMessage + 1 }, () => hit()) }))).toBeNull();
  });

  it("accepts progress between 0 and 1, and done", () => {
    expect(parseReaderMessage({ ...base, type: "search-progress", searchId: sid, fraction: 0.4 })).not.toBeNull();
    expect(parseReaderMessage({ ...base, type: "search-progress", searchId: sid, fraction: 1.2 })).toBeNull();
    expect(parseReaderMessage({ ...base, type: "search-done", searchId: sid })).not.toBeNull();
  });
});
