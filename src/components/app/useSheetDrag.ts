"use client";

import { useEffect, type RefObject } from "react";
import { haptic } from "./native";

/** Close a sheet after a downward drag of `dy` px on a sheet `height` px tall, released at `velocity` px/ms. */
export function shouldDismiss(dy: number, height: number, velocity: number): boolean {
  return dy > height * 0.3 || (dy > 24 && velocity > 0.6);
}

/**
 * Drag-to-close for a bottom sheet, as on iOS and Android: the sheet follows the finger down from its top (or from anywhere
 * while its own scroll is at the top), then either slides away and calls `onClose`, or springs back. Touch only: on a
 * desktop the sheets are centred dialogs. Under reduced motion the durations are 0 (tokens), so it simply jumps.
 */
export function useSheetDrag(panel: RefObject<HTMLElement | null>, onClose: () => void, enabled = true) {
  useEffect(() => {
    const el = panel.current;
    if (!el || !enabled) return;
    let startY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let dragging = false;
    let armed = false;
    let passed = false;

    const set = (y: number, animate: boolean) => {
      el.style.transition = animate ? "transform var(--dur-spring) var(--ease-spring)" : "none";
      el.style.transform = y ? `translateY(${y}px)` : "";
    };
    const start = (e: TouchEvent) => {
      // A drag may start only while the sheet's content is scrolled to the top; below that the finger scrolls the list.
      armed = el.scrollTop <= 0;
      dragging = false;
      passed = false;
      startY = lastY = e.touches[0].clientY;
      lastT = e.timeStamp;
      velocity = 0;
    };
    const move = (e: TouchEvent) => {
      if (!armed) return;
      const y = e.touches[0].clientY;
      const dy = y - startY;
      if (!dragging) {
        if (dy < 6) {
          if (dy < 0) armed = false; // an upward move is a scroll, not a drag
          return;
        }
        dragging = true;
      }
      e.preventDefault();
      velocity = (y - lastY) / Math.max(1, e.timeStamp - lastT);
      lastY = y;
      lastT = e.timeStamp;
      const off = Math.max(0, dy);
      set(off, false);
      const past = shouldDismiss(off, el.offsetHeight, 0);
      if (past !== passed) {
        passed = past;
        if (past) haptic();
      }
    };
    const end = () => {
      if (!dragging) return;
      dragging = false;
      const dy = Math.max(0, lastY - startY);
      if (shouldDismiss(dy, el.offsetHeight, velocity)) {
        el.style.transition = "transform var(--dur-base) var(--ease-out)";
        el.style.transform = "translateY(100%)";
        const done = () => {
          el.removeEventListener("transitionend", done);
          clearTimeout(timer);
          onClose();
          set(0, false);
        };
        const timer = window.setTimeout(done, 400);
        el.addEventListener("transitionend", done);
      } else {
        set(0, true);
      }
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [panel, onClose, enabled]);
}
