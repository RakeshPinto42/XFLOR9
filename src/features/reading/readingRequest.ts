"use client";

import { createRequest } from "@/lib/request";

/** From elsewhere on the site (the home page): open a catalogue book in the reader, by its id. */
export const readingRequest = createRequest<string>();

/** Catalogue ids are lowercase words and hyphens; anything else is never put into an address. */
export const readerPath = (bookId: string) => (/^[a-z0-9-]{1,120}$/.test(bookId) ? `/reading/${bookId}/read` : "/reading");
