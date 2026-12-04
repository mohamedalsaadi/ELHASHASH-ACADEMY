// Quick Reel / Story video (6.5 s, 1080x1920, silent, sound-off first) for the free live stream, in the LIVE brand.
//   node marketing/premiere/reel.mjs [--when "الخميس · 8:00 م"] [--slug math-12-free] [--teacher "..."]
// 0-2.2 s hook (LIVE, the title, the teacher) · 2.2-4.0 s the ask · 4.0-6.5 s end card that says what Dhirwa is.
// Text stays in Meta's 9:16 safe zone (x 120-888, y 288-1248). Frames are drawn deterministically in the browser and
// piped to ffmpeg; no audio track (add the score later if wanted). Output: marketing/premiere/out/dhirwa-live-reel.mp4
import { chromium } from "playwright";
import { spawn } from "node:child_process";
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
const WHEN = arg("when");
const SLUG = arg("slug");
const TEACHER = arg("teacher", "أستاذ سيد الحشاش");
const URL = SLUG ? `dhirwa.ae/premiere/${SLUG}` : "dhirwa.ae";
const LIVE = "#C8343E";
const FPS = 30;
const D = 6.5;
const TB = 2.2; // the ask
const TC = 4.0; // end card

const page = `<style>
${fontFaces(b64)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:"Plex",sans-serif;font-weight:500;direction:rtl;position:relative}
.scene{position:absolute;inset:0;opacity:0;overflow:hidden}
.dk{background:${DARK.ground};color:${DARK.ink}} .lt{background:${LIGHT.ground};color:${LIGHT.ink}}
.k{position:absolute;left:120px;right:192px;text-align:center;font-family:"Readex","Plex",sans-serif;font-weight:700;line-height:1.15;white-space:nowrap}
.s{position:absolute;left:120px;right:192px;text-align:center;font-size:48px;line-height:1.35}
.dk .s{color:${DARK.muted}} .lt .s{color:${LIGHT.muted}}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${GOLD};margin-inline-start:.08em;vertical-align:.05em}
.pillw{position:absolute;left:120px;right:192px;top:330px;display:flex;justify-content:center}
.pill{display:inline-flex;align-items:center;gap:16px;background:${LIVE};color:#fff;border-radius:999px;padding:16px 46px;font-family:"Readex",sans-serif;font-weight:700;font-size:64px;line-height:1.1}
.pill i{width:26px;height:26px;border-radius:50%;background:#fff}
.when{position:absolute;left:150px;right:222px;text-align:center;border:2px solid ${LIVE};background:${LIGHT.surface};border-radius:28px;padding:22px 16px;font-family:"Readex",sans-serif;font-weight:700;font-size:52px;line-height:1.3}
.cta{position:absolute;left:0;right:72px;display:flex;justify-content:center}
.cta span{background:${LIGHT.ink};color:${LIGHT.ground};border-radius:999px;padding:22px 56px;font-family:"Readex",sans-serif;font-weight:700;font-size:52px;white-space:nowrap}
.wm{position:absolute;left:120px;right:192px;text-align:center;font-family:"Reem Kufi",sans-serif;font-weight:700;font-size:180px;line-height:1.1}
.url{position:absolute;left:120px;right:192px;text-align:center;font-family:"Readex",sans-serif;font-weight:700;font-size:56px;direction:ltr}
</style>
<div id="sA" class="scene dk">${backdrop(DARK, { height: 640, id: "bdA" })}
  <div class="pillw" data-in="-1"><span class="pill"><i id="live-dot"></i>بث مباشر</span></div>
  <div class="s" style="top:470px" data-in="-1">مجاني · لطلاب الثانوية في الإمارات</div>
  <div class="k" style="top:600px;font-size:132px" data-in="-1">رياضيات الصف</div>
  <div class="k" style="top:780px;font-size:132px" data-in="0.3">الثاني عشر<span class="dot"></span></div>
  <div class="s" style="top:990px;font-size:56px" data-in="0.9">مع ${TEACHER}</div>
</div>
<div id="sB" class="scene lt">${backdrop(LIGHT, { height: 640, id: "bdB" })}
  <div class="k" style="top:520px;font-size:190px" data-in="${TB}">سجّل مجانًا</div>
  <div class="k" style="top:740px;font-size:130px" data-in="${TB + 0.35}">لتحضر البث<span class="dot"></span></div>
  ${WHEN ? `<div class="when" style="top:960px" data-in="${TB + 0.8}">${WHEN}</div>` : `<div class="s" style="top:960px" data-in="${TB + 0.8}">وليصلك الموعد</div>`}
</div>
<div id="sC" class="scene lt">${backdrop(LIGHT, { height: 640, id: "bdC" })}
  <div style="position:absolute;left:324px;top:330px">${mark(360, LIGHT.ink, 'id="mk"', "ridge")}</div>
  <div class="wm" style="top:640px" data-in="${TC + 0.15}">ذروة</div>
  <div class="s" style="top:850px;font-size:46px;color:${LIGHT.ink}" data-in="${TC + 0.45}">${WHAT.replace("،", "<br>")}</div>
  <div class="url" style="top:1010px" data-in="${TC + 0.7}">${URL}</div>
  <div class="cta" style="top:1110px" data-in="${TC + 0.95}"><span>${WHEN ? "سجّل مجانًا لتحضر البث" : "سجّل مجانًا"}</span></div>
</div>`;

const driver = `
const ease = (x) => { x = Math.min(Math.max(x, 0), 1); return 1 - Math.pow(1 - x, 4); };
const scenes = [["sA", 0, ${TB}], ["sB", ${TB}, ${TC}], ["sC", ${TC}, ${D + 1}]];
window.draw = (t) => {
  for (const [id, a, b] of scenes) document.getElementById(id).style.opacity = t >= a && t < b ? 1 : 0;
  for (const el of document.querySelectorAll("[data-in]")) {
    const at = parseFloat(el.dataset.in), p = ease((t - at) / 0.22);
    el.style.opacity = p;
    el.style.transform = "scale(" + (1.2 - 0.2 * p) + ")";
    el.style.filter = p < 1 ? "blur(" + 12 * (1 - p) + "px)" : "none";
  }
  // hard-cut punch on each scene change
  for (const [id, a] of scenes) { const q = ease((t - a) / 0.3); document.getElementById(id).style.transform = t >= a && q < 1 ? "scale(" + (1.05 - 0.05 * q) + ")" : "none"; }
  document.getElementById("live-dot").style.transform = "scale(" + (1 + 0.28 * Math.max(0, Math.sin(t * 7))) + ")";
  // backdrop ridges drift
  [["bdA", 0], ["bdB", ${TB}], ["bdC", ${TC}]].forEach(([id, a]) => {
    document.querySelectorAll("#" + id + " svg").forEach((s, i) => { s.style.transform = "translateX(" + (t - a) * [10, -14, 18][i] + "px)"; });
  });
  // the mark draws, then the gold point drops
  const m = ease((t - ${TC}) / 0.55);
  document.querySelectorAll("#mk .ridge").forEach((r, i) => { r.style.strokeDashoffset = 1 - ease((t - ${TC} - i * 0.07) / 0.5); });
  const c = document.querySelector("#mk circle"); const cp = ease((t - ${TC} - 0.05) / 0.25);
  c.style.opacity = cp; c.style.transform = "translateY(" + -14 * (1 - cp) + "px)";
};`;

mkdirSync(OUT, { recursive: true });
const file = join(OUT, "dhirwa-live-reel.mp4");
const ff = spawn("ffmpeg", ["-y", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "slow", "-movflags", "+faststart", "-an", file], { stdio: ["pipe", "inherit", "inherit"] });
const done = new Promise((res, rej) => { ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))); ff.on("error", rej); });

const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body>${page}<script>${driver}</script></body></html>`);
await p.evaluate(() => document.fonts.ready);
// Shrink any headline wider than the 768 px text zone (x 120-888) until it fits, so nothing is cut at the edge.
await p.evaluate(() => {
  for (const el of document.querySelectorAll(".k")) {
    let size = parseFloat(getComputedStyle(el).fontSize);
    el.style.display = "inline-block"; el.style.right = "auto"; el.style.left = "auto";
    const w = () => el.getBoundingClientRect().width;
    while (w() > 760 && size > 40) { size -= 2; el.style.fontSize = size + "px"; }
    el.style.display = ""; el.style.right = ""; el.style.left = "";
  }
});
const frames = Math.round(D * FPS);
for (let i = 0; i < frames; i++) {
  await p.evaluate((t) => window.draw(t), i / FPS);
  if (i === 0 || i === Math.round(TB * FPS) + 20 || i === Math.round(TC * FPS) + 45) await p.screenshot({ path: join(OUT, `reel-frame-${i}.png`) });
  ff.stdin.write(await p.screenshot({ type: "png" }));
}
ff.stdin.end();
await browser.close();
await done;
console.log("wrote", file, `${D}s`);
