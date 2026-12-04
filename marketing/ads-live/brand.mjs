// The LIVE Dhirwa brand (origin/main, dhirwa.ae), for ads only. Values copied from main's src/app/tokens.css,
// src/app/brand-svg.ts and src/components/motion/Backdrop.tsx. Never from a local trial branch (First light).
// Fonts: Readex Pro (headings) is the file main's own Next build serves; Plex (body) and Reem Kufi (wordmark only).

export const LIGHT = { ground: "#F5F5F7", surface: "#FFFFFF", hairline: "#E2E2E6", ink: "#1D1D1F", muted: "#636366", contour: "#8E8E93" };
export const DARK = { ground: "#000000", surface: "#1C1C1E", hairline: "#2F2F32", ink: "#F5F5F7", muted: "#A1A1A6", contour: "#636366" };
export const GOLD = "#E8B04B"; // summit gold: the one colour
export const UAE = "#1F6FD1"; // --color-line-ae, only as the backdrop's faint light, as on the live home page

/** @font-face rules; `src(file)` returns the url for a file in fonts/ (a relative path or a data: URI). */
export const fontFaces = (src) => `
@font-face{font-family:"Readex";src:url(${src("readex-ar.woff2")}) format("woff2");font-weight:500 700;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC,U+200C-200E}
@font-face{font-family:"Readex";src:url(${src("readex-lat.woff2")}) format("woff2");font-weight:500 700;unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:"Plex";src:url(${src("plex-ar-500.woff2")}) format("woff2");font-weight:500}
@font-face{font-family:"Plex";src:url(${src("plex-ar-700.woff2")}) format("woff2");font-weight:700}
@font-face{font-family:"Plex";src:url(${src("plex-lat-700.woff2")}) format("woff2");font-weight:700;unicode-range:U+0000-00FF}
@font-face{font-family:"Reem Kufi";src:url(${src("reem-kufi-700.woff2")}) format("woff2");font-weight:700}`;

const RIDGES = ["M4 43C16 39 24 17 32 15C40 17 48 39 60 43", "M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43", "M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43"];
/** The mark (brand-svg.ts): three ridges and the gold point. `cls` lets the reel draw the ridges. */
export const mark = (w, ridge, attrs = "", cls = "") =>
  `<svg ${attrs} width="${w}" height="${(w * 48) / 64}" viewBox="0 0 64 48" fill="none"><g stroke="${ridge}" stroke-width="3.2" stroke-linecap="round">${RIDGES.map((d) => `<path class="${cls}" ${cls ? 'pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"' : ""} d="${d}"/>`).join("")}</g><circle class="${cls ? "summit" : ""}" cx="32" cy="6.5" r="3.6" fill="${GOLD}"/></svg>`;

// The live home backdrop (Backdrop.tsx), still: three ridges of a few sine waves, each drawn three times like contour
// lines, a faint UAE-blue light at the top end and a gold light at the bottom start.
const W = 1600, H = 400;
function ridge(seed, amp, base, lift) {
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const x = (i / 64) * W;
    const n = 0.55 * Math.sin(x * 0.0042 + seed) + 0.3 * Math.sin(x * 0.0091 + seed * 2.1) + 0.15 * Math.sin(x * 0.0173 + seed * 0.7);
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${(base - lift - amp * n).toFixed(1)}`);
  }
  return pts.join("");
}
const LAYERS = [
  { seed: 1.3, amp: 70, base: 170, opacity: 0.3 },
  { seed: 3.9, amp: 95, base: 250, opacity: 0.42 },
  { seed: 6.2, amp: 120, base: 340, opacity: 0.55 },
].map((l) => ({ ...l, paths: [0, 16, 32].map((lift) => ridge(l.seed, l.amp, l.base, -lift)) }));

/** Full-frame backdrop for a 1080x1920 frame. `height` is how tall the ridge band is, from the bottom. */
export const backdrop = (t, { height = 900, id = "bd" } = {}) => `
<div id="${id}" style="position:absolute;inset:0;overflow:hidden;pointer-events:none">
  <div style="position:absolute;top:-340px;right:-260px;width:1100px;height:1100px;border-radius:50%;background:radial-gradient(closest-side,${UAE}21,transparent)"></div>
  <div style="position:absolute;bottom:-420px;left:-300px;width:1200px;height:1200px;border-radius:50%;background:radial-gradient(closest-side,${GOLD}2B,transparent)"></div>
  ${LAYERS.map((l, i) => `<svg class="${id}-r${i}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" fill="none" style="position:absolute;bottom:0;left:-15%;width:130%;height:${height}px;opacity:${l.opacity}">${l.paths.map((d, n) => `<path d="${d}" stroke="${t.contour}" stroke-width="2" vector-effect="non-scaling-stroke" opacity="${1 - n * 0.28}"/>`).join("")}</svg>`).join("")}
</div>`;

// The words. Claims only what exists (ad-playbook.md): video lessons with teachers, questions after each lesson,
// timed exams, progress in numbers, the parent view. No prices, counts, results, ministry or discount claims.
export const WHAT = "دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين";
export const TAG = "كل درس خطوة نحو الذروة";
