import { collapse, compare } from "foliate-js/epubcfi.js";
import { pdfPageOf } from "./protocol";

/**
 * Places in an imported book, on XPLOR9's side. The reader reports the page on screen as a
 * position: an EPUB range CFI or a PDF page. These are string operations only (no book content).
 */

/** The point to save as a bookmark for the page shown at `position`. */
export function bookmarkPoint(position: string): string {
  return pdfPageOf(position) !== null ? position : collapse(position);
}

/** Whether a saved bookmark point falls on the page shown at `position`. */
export function isOnPage(point: string, position: string): boolean {
  if (pdfPageOf(position) !== null) return point === position;
  try {
    return compare(point, collapse(position)) >= 0 && compare(point, collapse(position, true)) <= 0;
  } catch {
    return false;
  }
}
