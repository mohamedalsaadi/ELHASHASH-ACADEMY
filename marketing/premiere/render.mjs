// Story (1080x1920) and Feed (1080x1350) ads for the free live stream, in the LIVE brand (marketing/ads-live/brand.mjs).
// Story text stays in Meta's 9:16 safe zone (y 288-1248, x 120-888). Feed text stays in the centre 1:1 crop of the 4:5
// frame (y 135-1215), so the profile grid does not cut it. Every ad says what Dhirwa is (ad-playbook.md).
// Nothing is invented: pass the real date, time and slug when the owner has set them in /admin/premieres.
//   node marketing/premiere/render.mjs --when "الخميس 26 نوفمبر · 8:00 م" --slug math-12-free [--title "..."] [--teacher "..."]
// PNGs land in marketing/premiere/out.
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DARK, GOLD, LIGHT, WHAT, backdrop, fontFaces, mark } from "../ads-live/brand.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const FONTS = join(HERE, "..", "ads-live", "fonts");
const b64 = (f) => `data:font/woff2;base64,${readFileSync(join(FONTS, f)).toString("base64")}`;

const arg = (k, d = "") => {
  const i = process.argv.indexOf(`--${k}`);
  return i > -1 ? process.argv[i + 1] : d;
};
const WHEN = arg("when"); // e.g. "الخميس 26 نوفمبر · 8:00 م" (omitted: the ad asks people to register to get the time)
const SLUG = arg("slug");
const KICKER = arg("kicker"); // e.g. "بسبب الطلب الكبير" (a real reason, never invented)
const PART = arg("part"); // e.g. "الجزء الثاني", shown as a chip beside the LIVE pill
const TAG = arg("tag"); // file name suffix, so earlier renders stay
const TITLE = arg("title", "رياضيات الصف الثاني عشر");
const TEACHER = arg("teacher", "أستاذ سيد الحشاش");
const URL = SLUG ? `dhirwa.ae/premiere/${SLUG}` : "dhirwa.ae";
const LIVE = "#C8343E"; // --color-down on dhirwa.ae, the colour of the LIVE badge on the site

const FORMATS = {
  story: { w: 1080, h: 1920, safe: { top: 288, bottom: 672, left: 120, right: 192 }, k: 1, ridge: 700 },
  feed: { w: 1080, h: 1350, safe: { top: 135, bottom: 135, left: 96, right: 96 }, k: 0.82, ridge: 480 },
};

const css = (t, f) => {
  const px = (n) => `${Math.round(n * f.k)}px`;
  return `${fontFaces(b64)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${f.w}px;height:${f.h}px;overflow:hidden}
body{background:${t.ground};color:${t.ink};font-family:"Plex",sans-serif;font-weight:500;direction:rtl;position:relative}
.safe{position:absolute;top:${f.safe.top}px;bottom:${f.safe.bottom}px;left:${f.safe.left}px;right:${f.safe.right}px;display:flex;flex-direction:column;align-items:center;text-align:center}
h1,.d{font-family:"Readex","Plex",sans-serif;font-weight:700;text-wrap:balance}
.pill{display:inline-flex;align-items:center;gap:${px(16)};background:${LIVE};color:#fff;border-radius:999px;padding:${px(14)} ${px(40)};font-family:"Readex",sans-serif;font-weight:700;font-size:${px(54)};line-height:1.1}
.pill i{width:${px(22)};height:${px(22)};border-radius:50%;background:#fff;box-shadow:0 0 0 ${px(10)} rgb(255 255 255/.28)}
.kick{font-family:"Readex",sans-serif;font-weight:700;font-size:${px(50)};margin-bottom:${px(22)}}
.row{display:flex;gap:${px(14)};align-items:center;flex-wrap:wrap;justify-content:center}
.part{border:3px solid ${t.ink};border-radius:999px;padding:${px(11)} ${px(34)};font-family:"Readex",sans-serif;font-weight:700;font-size:${px(50)};line-height:1.1}
.free{margin-top:${px(26)};font-size:${px(46)};color:${t.muted}}
h1{font-size:${px(98)};line-height:1.2;margin-top:${px(26)}}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${GOLD};margin-inline-start:.1em;vertical-align:.05em}
.teacher{margin-top:${px(14)};font-size:${px(42)};color:${t.muted}}
.when{margin-top:${px(32)};width:100%;border:2px solid ${LIVE};background:${t.surface};border-radius:${px(26)};padding:${px(22)} ${px(16)};font-family:"Readex",sans-serif;font-weight:700;font-size:${px(48)};line-height:1.3}
.cta{margin-top:${px(34)};background:${t.ink};color:${t.ground};border-radius:999px;padding:${px(20)} ${px(44)};font-family:"Readex",sans-serif;font-weight:700;font-size:${px(46)};white-space:nowrap}
.mid{flex:1;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center}
.tight h1{font-size:${px(84)};margin-top:${px(14)}}
.tight .free{margin-top:${px(14)}}
.tight .teacher{font-size:${px(38)}}
.tight .when{margin-top:${px(20)};padding:${px(12)} ${px(16)};font-size:${px(44)}}
.tight .cta{margin-top:${px(20)};padding:${px(16)} ${px(40)}}
.foot{display:flex;flex-direction:column;align-items:center;gap:${px(8)}}
.wm{display:flex;align-items:center;gap:${px(16)};font-family:"Reem Kufi",sans-serif;font-weight:700;font-size:${px(66)};line-height:1}
.what{font-size:${px(27)};color:${t.muted};max-width:100%;white-space:nowrap}
.url{font-family:"Readex",sans-serif;font-weight:700;font-size:${px(URL.length > 26 ? 34 : 44)};direction:ltr;letter-spacing:.01em;white-space:nowrap}
`;
};

const html = (t, f) => `<style>${css(t, f)}</style>${backdrop(t, { height: f.ridge })}<div class="safe${WHEN ? " tight" : ""}">
  <div class="mid">${KICKER ? `<p class="kick">${KICKER}</p>` : ""}<div class="row"><span class="pill"><i></i>بث مباشر</span>${PART ? `<span class="part">${PART}</span>` : ""}</div>
  <p class="free">مجاني · لطلاب الثانوية في الإمارات</p>
  <h1>${TITLE}<span class="dot"></span></h1>
  ${TEACHER ? `<p class="teacher">مع ${TEACHER}</p>` : ""}
  ${WHEN ? `<div class="when">${WHEN}</div>` : ""}
  <div class="cta">${WHEN ? "سجّل مجانًا لتحضر البث" : "سجّل مجانًا ليصلك الموعد"}</div>
  </div>
  <div class="foot"><div class="wm">${mark(Math.round(78 * f.k), t.ink)}<span>ذروة</span></div><p class="what">${WHAT}</p><p class="url">${URL}</p></div>
</div>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
let bad = 0;
for (const [fname, f] of Object.entries(FORMATS)) {
  for (const [tname, t] of [["dark", DARK], ["light", LIGHT]]) {
    const p = await browser.newPage({ viewport: { width: f.w, height: f.h }, deviceScaleFactor: 1 });
    await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body>${html(t, f)}</body></html>`);
    await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => {
      const s = document.querySelector(".safe"), r = s.getBoundingClientRect();
      const out = [...s.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.top < r.top - 1 || b.bottom > r.bottom + 1 || b.left < r.left - 1 || b.right > r.right + 1); });
      return s.scrollHeight > s.clientHeight + 1 || out.length > 0;
    });
    if (over) { bad++; console.warn(fname, tname, "OVERFLOWS the safe zone"); }
    const file = `dhirwa-live${TAG ? `-${TAG}` : ""}-${fname}-${tname}.png`;
    await p.screenshot({ path: join(OUT, file) });
    await p.close();
    console.log("wrote", file);
  }
}
await browser.close();
process.exitCode = bad ? 1 : 0;
