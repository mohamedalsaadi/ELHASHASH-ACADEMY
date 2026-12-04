// Three still Instagram Story ads (1080x1920 PNG) in the LIVE brand: A student, B parent, C what Dhirwa is.
// Text stays in Meta's 9:16 ad safe zone (y 288-1248, x 120-888); the bottom 35% holds only the backdrop, under the
// CTA button. Run: node marketing/ads-live/stills.mjs   (PNGs in marketing/ads-live/out)
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK, GOLD, LIGHT, TAG, WHAT, backdrop, fontFaces, mark } from "./brand.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const b64 = (f) => `data:font/woff2;base64,${readFileSync(join(HERE, "fonts", f)).toString("base64")}`;

const css = (t) => `${fontFaces(b64)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{background:${t.ground};color:${t.ink};font-family:"Plex",sans-serif;font-weight:500;direction:rtl;position:relative}
.safe{position:absolute;top:288px;bottom:672px;left:120px;right:192px;display:flex;flex-direction:column;align-items:center;text-align:center}
h1,h2,.d{font-family:"Readex","Plex",sans-serif;font-weight:700;text-wrap:balance}
.kick{font-size:44px;color:${t.muted}}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${GOLD};margin-inline-start:.1em;vertical-align:.05em}
.foot{margin-top:auto;display:flex;flex-direction:column;align-items:center;gap:8px}
.wm{display:flex;align-items:center;gap:16px;font-family:"Reem Kufi",sans-serif;font-weight:700;font-size:72px;line-height:1}
.tag{font-size:34px;color:${t.muted}}
.url{font-family:"Readex",sans-serif;font-weight:700;font-size:46px;direction:ltr;letter-spacing:.02em}
`;
const foot = (t, withMark = true) => `<div class="foot"><div class="wm">${withMark ? mark(84, t.ink) : ""}<span>ذروة</span></div><p class="tag">${TAG}</p><p class="url">dhirwa.ae</p></div>`;

const ads = {
  // A · student, dark: the three steps ARE the headline; each says what it is underneath.
  "a-student": () => {
    const t = DARK;
    return `<style>${css(t)}
.steps{margin-top:26px;width:100%;display:flex;flex-direction:column;gap:16px}
.step{border:2px solid ${t.hairline};background:${t.surface};border-radius:22px;padding:14px 0 16px}
.step .d{font-size:96px;line-height:1.15;color:${t.ink}}
.step p{font-size:36px;color:${t.muted}}
.step.g{border-color:${GOLD}}
</style>${backdrop(t, { height: 700 })}<div class="safe">
  <p class="kick">ذاكر بثلاث خطوات</p>
  <div class="steps">
    <div class="step"><p class="d">درس</p><p>فيديو مع مدرّس</p></div>
    <div class="step"><p class="d">أسئلة</p><p>بعد كل درس</p></div>
    <div class="step g"><p class="d">اختبار<span class="dot"></span></p><p>بوقت محدد</p></div>
  </div>
  ${foot(t)}
</div>`;
  },

  // B · parent, light: the parent view's real field with a sample number, labelled as one.
  "b-parent": () => {
    const t = LIGHT;
    return `<style>${css(t)}
h1{font-size:104px;line-height:1.2;margin-top:12px}
.card{margin-top:40px;width:600px;border-radius:22px;background:${t.surface};border:2px solid ${t.hairline};box-shadow:0 2px 6px rgb(0 0 0/.05),0 22px 44px -18px rgb(0 0 0/.2);padding:28px 20px 24px}
.card .l{font-size:36px;color:${t.muted}}
.card .n{font-family:"Readex",sans-serif;font-weight:700;font-size:170px;line-height:1.05;direction:ltr}
.card .s{font-size:28px;color:${t.muted}}
</style>${backdrop(t, { height: 700 })}<div class="safe">
  <p class="kick">لأولياء الأمور</p>
  <h1>تابع مذاكرة أبنائك بالأرقام<span class="dot"></span></h1>
  <div class="card"><p class="l">الدروس المكتملة هذا الأسبوع</p><p class="n">12</p><p class="s">مثال توضيحي</p></div>
  ${foot(t)}
</div>`;
  },

  // C · what it is, light: the mark, then the plain sentence as the headline.
  "c-what": () => {
    const t = LIGHT;
    return `<style>${css(t)}
h1{font-size:100px;line-height:1.22;margin-top:34px}
.sub{margin-top:26px;font-size:44px;color:${t.muted};line-height:1.5}
</style>${backdrop(t, { height: 760 })}<div class="safe">
  ${mark(250, t.ink)}
  <h1>${WHAT.split("،")[0]}<span class="dot"></span></h1>
  <p class="sub">مع مدرّسين، وأسئلة بعد كل درس،<br>واختبار بوقت محدد</p>
  ${foot(t, false)}
</div>`;
  },
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
let bad = 0;
for (const [name, html] of Object.entries(ads)) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body>${html()}</body></html>`);
  await p.evaluate(() => document.fonts.ready);
  const fam = await p.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family).join(","));
  const over = await p.evaluate(() => {
    const s = document.querySelector(".safe"), r = s.getBoundingClientRect();
    const out = [...s.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.top < r.top - 1 || b.bottom > r.bottom + 1 || b.left < r.left - 1 || b.right > r.right + 1); });
    return s.scrollHeight > s.clientHeight + 1 || out.length > 0;
  });
  if (over) { bad++; console.warn(name, "OVERFLOWS the safe zone"); }
  await p.screenshot({ path: join(OUT, `dhirwa-story-${name}.png`) });
  await p.close();
  console.log("wrote", `dhirwa-story-${name}.png`, "fonts:", fam);
}
await browser.close();
process.exitCode = bad ? 1 : 0;
