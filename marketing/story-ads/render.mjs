// Three still Instagram Story ads (1080x1920 PNG) for the paid test: A student, B parent, C what Dhirwa is.
// Text stays in Meta's 9:16 ad safe zone (y 288-1248, x 120-888); the bottom 35% is left for the CTA button.
// Run from the repo root: node marketing/story-ads/render.mjs   (PNGs land in marketing/story-ads/out)
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const FONTS = join(HERE, "..", "reels", "fonts");
const font = (fam, file, w, range = "") =>
  `@font-face{font-family:"${fam}";src:url(data:font/woff2;base64,${readFileSync(join(FONTS, file)).toString("base64")}) format("woff2");font-weight:${w}${range}}`;

const INK = "#1D1D1F", GROUND = "#F5F5F7", MUTED = "#636366", GOLD = "#E8B04B";
const RIDGES = ["M4 43C16 39 24 17 32 15C40 17 48 39 60 43", "M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43", "M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43"];
const mark = (w, c) =>
  `<svg width="${w}" height="${(w * 48) / 64}" viewBox="0 0 64 48" fill="none"><g stroke="${c}" stroke-width="3.2" stroke-linecap="round">${RIDGES.map((d) => `<path d="${d}"/>`).join("")}</g><circle cx="32" cy="6.5" r="3.6" fill="${GOLD}"/></svg>`;

// shared sign-off: mark + ذروة, what it is, address
const foot = (c, m) => `
<div class="foot">
  <div class="wm">${mark(96, c)}<span>ذروة</span></div>
  <p class="what" style="color:${m}">دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين</p>
  <p class="url">dhirwa.ae</p>
</div>`;

const RIDGE = "M0 306C140 300 240 268 340 262C430 257 470 240 540 196C610 152 660 78 720 70C780 78 830 152 900 196C970 240 1010 262 1100 268C1200 275 1300 300 1440 306";
const ridge = (c) => `<svg style="position:absolute;left:-30px;top:1330px" width="1140" height="260" viewBox="0 0 1440 360" preserveAspectRatio="none" fill="none"><path d="${RIDGE}" stroke="${c}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;

const css = (bg, fg) => `
${font("Plex AR", "plex-ar-500.woff2", 500)}${font("Plex AR", "plex-ar-700.woff2", 700)}
${font("Plex AR", "plex-lat-700.woff2", 700, ";unicode-range:U+0000-00FF")}${font("Reem Kufi", "reem-kufi-700.woff2", 700)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{background:${bg};color:${fg};font-family:"Plex AR",sans-serif;font-weight:700;direction:rtl;position:relative}
.safe{position:absolute;top:288px;bottom:672px;left:120px;right:192px;display:flex;flex-direction:column}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${GOLD};margin-inline-start:.1em;vertical-align:.05em}
.foot{margin-top:auto;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}
.wm{display:flex;align-items:center;gap:18px;font-family:"Reem Kufi",sans-serif;font-size:76px;line-height:1}
.what{font-size:38px;font-weight:500;line-height:1.35}
.url{font-size:44px;direction:ltr;letter-spacing:.02em}
`;

const ads = {
  // A · student: the question they already have, three real answers
  "a-student": () => `<style>${css(INK, GROUND)}
h1{font-size:128px;line-height:1.1;text-align:center}
ul{list-style:none;margin-top:36px;display:flex;flex-direction:column;gap:14px}
li{height:92px;border-radius:28px;background:#2C2C2E;display:flex;align-items:center;justify-content:center;font-size:58px}
li.g{box-shadow:inset 0 0 0 4px ${GOLD}}
</style>${ridge("#3A3A3C")}<div class="safe">
  <h1>الامتحان<br>بكرة؟</h1>
  <ul><li>درس فيديو</li><li>أسئلة بعد كل درس</li><li class="g">اختبار بوقت</li></ul>
  ${foot(GROUND, "#A1A1A6")}
</div>`,

  // B · parent: stop guessing, see the number (real parent-view field, sample number labelled)
  "b-parent": () => `<style>${css(GROUND, INK)}
.q{font-size:60px;color:${MUTED};text-align:center;font-weight:500}
h1{font-size:120px;line-height:1.15;text-align:center}
.card{margin:44px auto 0;width:560px;border-radius:40px;background:#fff;border:3px solid #D1D1D6;padding:30px 20px 26px;text-align:center}
.card .l{font-size:36px;color:${MUTED};font-weight:500}
.card .n{font-size:160px;line-height:1.05;direction:ltr}
.card .s{font-size:28px;color:${MUTED};font-weight:500}
</style>${ridge("#D1D1D6")}<div class="safe">
  <p class="q">ولدك يقول: ذاكرت.</p>
  <h1>لا تخمّن،<br>شوفها بالأرقام<span class="dot"></span></h1>
  <div class="card"><p class="l">الدروس المكتملة هذا الأسبوع</p><p class="n">12</p><p class="s">مثال توضيحي</p></div>
  ${foot(INK, MUTED)}
</div>`,

  // C · what it is, said plainly: the line itself is the headline
  "c-what": () => `<style>${css(GROUND, INK)}
.top{display:flex;justify-content:center;margin-bottom:40px}
h1{font-size:112px;line-height:1.2;text-align:center}
.feat{margin-top:44px;font-size:46px;color:${MUTED};font-weight:500;text-align:center;line-height:1.5}
.feat b{color:${INK}}
.foot2{margin-top:auto;text-align:center}
.foot2 .wm{justify-content:center;font-size:72px}
.foot2 .url{margin-top:12px}
</style>${ridge("#D1D1D6")}<div class="safe">
  <div class="top">${mark(220, INK)}</div>
  <h1>دروس تقوية<br>أونلاين لطلاب<br>الثانوية<span class="dot"></span></h1>
  <p class="feat">فيديو مع مدرّسين · أسئلة بعد كل درس<br>اختبار بوقت · تقدّمك بالأرقام</p>
  <div class="foot2"><div class="wm"><span>ذروة</span></div><p class="url">dhirwa.ae</p></div>
</div>`,
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const [name, html] of Object.entries(ads)) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body>${html()}</body></html>`);
  await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => { const s = document.querySelector(".safe"); return s.scrollHeight > s.clientHeight || s.scrollWidth > s.clientWidth; });
  if (over) console.warn(name, "overflows the safe zone");
  await p.screenshot({ path: join(OUT, `dhirwa-story-${name}.png`) });
  await p.close();
  console.log("wrote", `dhirwa-story-${name}.png`);
}
await browser.close();
