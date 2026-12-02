import { describe, expect, it, vi } from "vitest";
import { createRequest } from "./request";

describe("createRequest", () => {
  it("hands a request over once", () => {
    const r = createRequest<string>();
    expect(r.take()).toBeNull();
    r.send("tape-1");
    expect(r.take()).toBe("tape-1");
    expect(r.take()).toBeNull(); // never replayed
  });

  it("keeps only the latest request until it is taken", () => {
    const r = createRequest<string>();
    r.send("a");
    r.send("b");
    expect(r.take()).toBe("b");
  });

  it("tells listeners when a request arrives, and stops after unsubscribing", () => {
    const r = createRequest<number>();
    const l = vi.fn();
    const off = r.subscribe(l);
    r.send(1);
    off();
    r.send(2);
    expect(l).toHaveBeenCalledTimes(1);
  });
});
