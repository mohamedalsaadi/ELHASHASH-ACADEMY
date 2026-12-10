"use client";

import { useSyncExternalStore } from "react";

/** The apps give a window this wide the tablet rail instead of the phone tabs (the unfolded Honor is 724 px, 45rem). */
export const RAIL_QUERY = "(min-width: 40rem)";

/**
 * A media query that stays true to the window: it flips when a foldable opens or closes, a tablet rotates, or the app
 * is resized in split view. False on the server, so the first paint matches the server render.
 */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
