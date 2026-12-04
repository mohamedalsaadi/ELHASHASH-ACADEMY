// Dhirwa invite-a-friend picture: feed (1080x1350) and story (1080x1920), Arabic and English.
// Run from the worktree (it reads messages/*.json from the current folder):
//   node marketing/referral/render.mjs [percent]      (PNGs land in marketing/referral/out)
// The words come from messages/{ar,en}.json "referralAd", the same source as the popup and the email. Colours are the
// site's tokens (src/app/tokens.css): ground #F5F5F7, ink #1D1D1F, summit gold #E8B04B (used once, for the reward).
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const MSG = (l) => JSON.parse(readFileSync(join(process.cwd(), "messages", `${l}.json`), "utf8")).referralAd;
const pct = process.argv[2] ?? "5";
const fill = (s) => s.replaceAll("{pct}", pct);

const GOLD = "#E8B04B";
const INK = "#1D1D1F";
const MUTED = "#636366";
const HAIR = "#D2D2D7";

// The mark (src/app/brand-svg.ts): three ridges and the gold point.
const RIDGES = [
  "M4 43C16 39 24 17 32 15C40 17 48 39 60 43",
  "M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43",
  "M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43",
];
const mark = (w) =>
  `<svg width="${w}" height="${(w * 48) / 64}" viewBox="0 0 64 48" fill="none"><g stroke="${INK}" stroke-width="3.2" stroke-linecap="round">${RIDGES.map((d) => `<path d="${d}"/>`).join("")}</g><circle cx="32" cy="6.5" r="3.6" fill="${GOLD}"/></svg>`;

// The site's ridge (Ridge.tsx, 1440 x 360): a quiet line across the lower part of the picture.
const RIDGE = "M0 306C140 300 240 268 340 262C430 257 470 240 540 196C610 152 660 78 720 70C780 78 830 152 900 196C970 240 1010 262 1100 268C1200 275 1300 300 1440 306";

function page(locale, h) {
  const t = MSG(locale);
  const ar = locale === "ar";
  const dir = ar ? "rtl" : "ltr";
  const story = h > 1500;
  const wm = ar
    ? `<span style="font-family:'Reem Kufi',sans-serif;font-weight:700;font-size:${story ? 72 : 64}px">ذروة</span>`
    : `<span style="font-family:'Readex Pro',sans-serif;font-weight:700;font-size:${story ? 60 : 54}px;letter-spacing:.04em">Dhirwa</span>`;
  const rules = ["rule1", "rule2", "rule3"].map((k) => `<li><i></i>${t[k]}</li>`).join("");
  const circle = story ? 300 : 250;
  return `<!doctype html><html dir="${dir}" lang="${locale}"><head><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&family=Readex+Pro:wght@500;700&family=Reem+Kufi:wght@700&display=block');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:${h}px;overflow:clip}
body{background:#F5F5F7;color:${INK};font-family:'IBM Plex Sans Arabic',sans-serif;position:relative;direction:${dir};-webkit-font-smoothing:antialiased}
.wrap{position:absolute;inset:0;padding:${story ? 130 : 78}px 90px 0;display:flex;flex-direction:column;gap:${story ? 56 : 34}px}
.wm{display:flex;align-items:center;gap:18px}
.row{display:flex;align-items:center;justify-content:space-between;gap:36px}
h1{font-family:'Readex Pro','IBM Plex Sans Arabic',sans-serif;font-size:${story ? 92 : 76}px;line-height:1.22;font-weight:700;flex:1;min-width:0}
.sun{flex:none;width:${circle}px;height:${circle}px;border-radius:50%;background:${GOLD};display:grid;place-items:center;font-family:'Readex Pro',sans-serif;font-weight:700;font-size:${circle * 0.42}px;direction:ltr;letter-spacing:-.02em}
.lede{font-size:${story ? 44 : 38}px;line-height:1.55;color:${MUTED};font-weight:500}
ul{list-style:none;display:flex;flex-direction:column;gap:${story ? 18 : 12}px;font-size:${story ? 42 : 36}px;font-weight:500}
li{display:flex;align-items:center;gap:20px}
li i{width:14px;height:14px;border-radius:50%;background:${MUTED};flex:none}
.how{font-size:${story ? 36 : 31}px;color:${MUTED};line-height:1.55;font-weight:500}
.ridge{position:absolute;left:-30px;bottom:${story ? 300 : 200}px;overflow:visible}
.base{position:absolute;left:0;right:0;bottom:0;height:${story ? 300 : 200}px;background:#F5F5F7;border-top:2px solid ${HAIR};padding:${story ? 44 : 30}px 90px 0;display:flex;align-items:flex-start;justify-content:space-between;gap:40px}
.copy{display:flex;flex-direction:column;gap:10px;flex:1;min-width:0}
.what{font-size:${story ? 38 : 33}px;font-weight:500;line-height:1.5}
.tag{font-size:${story ? 32 : 28}px;color:${MUTED};font-weight:500}
.url{flex:none;font-family:'Readex Pro',sans-serif;font-size:${story ? 46 : 40}px;font-weight:700;direction:ltr;letter-spacing:.02em;padding-top:4px}
</style></head><body>
<div class="wrap">
  <div class="wm">${mark(story ? 92 : 80)}${wm}</div>
  <div class="row"><h1>${fill(t.title)}</h1><div class="sun">${pct}%</div></div>
  <p class="lede">${fill(t.line)}</p>
  <ul>${rules}</ul>
  <p class="how">${t.emailHow}</p>
</div>
<svg class="ridge" viewBox="0 0 1440 360" preserveAspectRatio="none" width="1500" height="${story ? 300 : 190}" fill="none">
  <path d="${RIDGE}" stroke="${INK}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
</svg>
<div class="base"><div class="copy"><p class="what">${t.what}</p><p class="tag">${t.tagline}</p></div><div class="url">dhirwa.ae</div></div>
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const locale of ["ar", "en"]) {
  for (const [name, h] of [["feed", 1350], ["story", 1920]]) {
    const p = await browser.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: 1 });
    await p.setContent(page(locale, h), { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: join(OUT, `referral-${locale}-${name}.png`) });
    await p.close();
    console.log("wrote", `referral-${locale}-${name}.png`);
  }
}
await browser.close();
