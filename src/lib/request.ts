"use client";

import { useEffect, useRef } from "react";

/**
 * A one-off request from elsewhere on the site, like "play this tape" from a home-page card.
 * The section that owns the thing picks it up: straight away if it's already open, or as soon as
 * it opens. Each request is handed over once, so reopening a section never replays an old one.
 */
export interface Request<T> {
  send(value: T): void;
  /** The waiting request, handed over once (null when there is none). */
  take(): T | null;
  subscribe(listener: () => void): () => void;
}

export function createRequest<T>(): Request<T> {
  let pending: { value: T } | null = null;
  const listeners = new Set<() => void>();
  return {
    send(value) {
      pending = { value };
      listeners.forEach((l) => l());
    },
    take() {
      const p = pending;
      pending = null;
      return p ? p.value : null;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** Handles requests while the component is mounted, including one that arrived before it mounted. */
export function useRequest<T>(request: Request<T>, handle: (value: T) => void) {
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    const run = () => {
      const value = request.take();
      if (value !== null) latest.current(value);
    };
    run();
    return request.subscribe(run);
  }, [request]);
}
