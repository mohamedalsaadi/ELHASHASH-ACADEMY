// The welcome scene's "climb": how far the visitor has swiped through the story (0 at the first page, 1 at the last)
// becomes the camera's height. Pure maths, so it is unit-tested and the component only writes the transforms.

/** Swipe progress 0..1 from a horizontal scroller. RTL scrollers report a negative scrollLeft in current browsers. */
export function swipeProgress(scrollLeft: number, scrollWidth: number, clientWidth: number): number {
  const span = scrollWidth - clientWidth;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, Math.abs(scrollLeft) / span));
}

/** The page a progress value rests on, for `count` pages. */
export function pageAt(progress: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(progress * (count - 1))));
}

/** How far each ridge layer sinks as the camera rises: far layers barely, near ones most (fractions of the screen height). */
export const LAYER_SINK = [0.05, 0.1, 0.18] as const;

/** Where the summit point starts (from the start edge, as a fraction of the width) and where the peak is (the centre). */
export const SUMMIT_FROM = 0.18;
export const SUMMIT_TO = 0.5;
/** How high it climbs, as a fraction of the screen height. */
export const SUMMIT_RISE = 0.62;

export type ClimbFrame = {
  /** translateY in px for each ridge layer (positive: down). */
  layers: number[];
  /** The summit point's offset in px: x along the reading direction (negative in RTL), y up (negative). */
  summit: { x: number; y: number };
  /** True once the visitor stands on the last page: the point is at the peak. */
  peak: boolean;
};

/** One frame of the climb for a screen of `width` x `height` px. The rise eases out, so the last steps feel like arrival. */
export function climbFrame(progress: number, width: number, height: number, rtl: boolean): ClimbFrame {
  const p = Math.min(1, Math.max(0, progress));
  const rise = 1 - (1 - p) * (1 - p);
  return {
    layers: LAYER_SINK.map((s) => round(p * s * height)),
    summit: { x: round((rtl ? -1 : 1) * p * (SUMMIT_TO - SUMMIT_FROM) * width), y: round(-rise * SUMMIT_RISE * height) },
    peak: p >= 0.98,
  };
}

const round = (n: number) => Math.round(n * 10) / 10 + 0;
