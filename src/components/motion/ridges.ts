// The brand's landscape: ridgelines like the logo's, drawn as map contours. Shared by the website backdrop (GSAP,
// marketing pages) and the apps' welcome scene (CSS), so both show the same mountains.

export const RIDGE_W = 1600;
export const RIDGE_H = 400;

/** A ridge made of a few sine waves, rounded so the server and the browser print the same path. */
export function ridge(seed: number, amp: number, base: number, lift: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 64; i++) {
    const x = (i / 64) * RIDGE_W;
    const n = 0.55 * Math.sin(x * 0.0042 + seed) + 0.3 * Math.sin(x * 0.0091 + seed * 2.1) + 0.15 * Math.sin(x * 0.0173 + seed * 0.7);
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${(base - lift - amp * n).toFixed(1)}`);
  }
  return pts.join("");
}

// Far, middle and near ridge. Each is drawn three times, a little apart, like contour lines on a map.
// x/y/dur: the slow drift; depth: how far the layer moves with scroll (website) or with the climb (apps).
export const RIDGE_LAYERS = [
  { seed: 1.3, amp: 70, base: 170, opacity: 0.3, x: 36, y: 6, dur: 26, depth: 0.04 },
  { seed: 3.9, amp: 95, base: 250, opacity: 0.42, x: -48, y: 9, dur: 21, depth: 0.09 },
  { seed: 6.2, amp: 120, base: 340, opacity: 0.55, x: 60, y: 12, dur: 17, depth: 0.16 },
].map((l) => ({ ...l, paths: [0, 16, 32].map((lift) => ridge(l.seed, l.amp, l.base, -lift)) }));
