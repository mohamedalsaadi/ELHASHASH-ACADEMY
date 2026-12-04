// Quick reel (about 9.4 s, 1080x1920, HyperFrames) in the LIVE brand. Run from marketing/ads-live:
//   node reel.mjs && (cd ../reels && ~/lemo-opuscar/.venv/bin/python score.py live) && cd reel && npx hyperframes check --json
// 0-2.45 s hook and the three real steps in hard cuts; 2.45-7.1 s Sultan's existing line «ذروة: دروس تقوية أونلاين
// لطلاب الثانوية، مع مدرّسين» (cut from reel U, no new voice spend) as kinetic type; 7.15-9.4 s the end card.
// Text stays in Meta's 9:16 ad safe zone: x 120-888, y 288-1248.
import { writeFileSync } from "node:fs";
import { DARK, GOLD, LIGHT, TAG, backdrop, fontFaces, mark } from "./brand.mjs";

const D = 9.4;
const V = 2.45; // voice start; its words (from voice/u-alignment.json, minus the 9.70 s cut point) land at V + offset
const W = { name: 0.15, lessons: 1.04, students: 2.45, teachers: 3.73, end: 4.63 };
const TE = 7.15; // end card: 2.25 s held

const sfx = [
  ["whoosh", 0.8, 0.4], ["whoosh", 1.35, 0.4], ["whoosh", 1.9, 0.45], ["whoosh", V, 0.45],
  ["pop", 1.9, 0.4], ["whoosh", TE, 0.5], ["pop", TE + 0.26, 0.5],
];

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
${fontFaces((f) => `assets/fonts/${f}`)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:${LIGHT.ground}}
#root{position:absolute;inset:0;background:${LIGHT.ground};font-family:"Plex",sans-serif;font-weight:500}
.scene{position:absolute;inset:0;opacity:0;overflow:hidden}
.dk{background:${DARK.ground};color:${DARK.ink}}
.lt{background:${LIGHT.ground};color:${LIGHT.ink}}
.k{position:absolute;left:120px;right:192px;text-align:center;font-family:"Readex","Plex",sans-serif;font-weight:700;line-height:1.15;white-space:nowrap}
.s{position:absolute;left:120px;right:192px;text-align:center;font-size:52px;line-height:1.3}
.dk .s{color:${DARK.muted}} .lt .s{color:${LIGHT.muted}}
.hide{opacity:0}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:${GOLD};margin-inline-start:.08em;vertical-align:.05em}
.wmk{position:absolute;left:120px;right:192px;text-align:center;font-family:"Reem Kufi",sans-serif;font-weight:700}
#mk{position:absolute;left:324px;top:390px}
.end{position:absolute;left:120px;right:192px;text-align:center;color:${LIGHT.ink}}
.e-wm{top:680px;font-family:"Reem Kufi",sans-serif;font-weight:700;font-size:190px;line-height:1.1;clip-path:inset(0 0 100% 0)}
.e-what{top:915px;font-size:46px;line-height:1.35;clip-path:inset(0 0 100% 0)}
.e-tag{top:1052px;font-size:42px;color:${LIGHT.muted}}
.e-tag span{display:inline-block;opacity:0}
.e-url{top:1140px;font-family:"Readex",sans-serif;font-weight:700;font-size:58px;line-height:1.1;direction:ltr;clip-path:inset(0 0 100% 0)}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
  <div id="take" class="clip" data-start="0" data-duration="${D}" data-track-index="1" data-layout-allow-overflow data-layout-allow-overlap>

    <div id="sA" class="scene dk" style="opacity:1">
      ${backdrop(DARK, { height: 640, id: "bdA" })}
      <div id="h1" class="k" style="top:560px;font-size:150px">ذاكر بثلاث</div>
      <div id="h2" class="k" style="top:740px;font-size:150px">خطوات<span class="dot"></span></div>
    </div>
    <div id="sB" class="scene lt">
      <div id="b1" class="k" style="top:620px;font-size:260px">درس.</div>
      <div class="s" style="top:960px">فيديو مع مدرّس</div>
    </div>
    <div id="sC" class="scene dk">
      <div id="c1" class="k" style="top:620px;font-size:260px">أسئلة.</div>
      <div class="s" style="top:960px">بعد كل درس</div>
    </div>
    <div id="sD" class="scene lt">
      <div id="d1" class="k" style="top:620px;font-size:250px">اختبار<span class="dot"></span></div>
      <div class="s" style="top:960px">بوقت محدد</div>
    </div>
    <div id="sW" class="scene dk">
      ${backdrop(DARK, { height: 640, id: "bdW" })}
      <div id="w0" class="wmk hide" style="top:330px;font-size:230px;line-height:1.1">ذروة</div>
      <div id="w1" class="k hide" style="top:690px;font-size:84px">دروس تقوية أونلاين</div>
      <div id="w2" class="k hide" style="top:830px;font-size:84px">لطلاب الثانوية</div>
      <div id="w3" class="k hide" style="top:970px;font-size:84px">مع مدرّسين<span class="dot"></span></div>
    </div>
    <div id="sE" class="scene lt">
      ${backdrop(LIGHT, { height: 640, id: "bdE" })}
      ${mark(360, LIGHT.ink, 'id="mk"', "ridge")}
      <div id="ewm" class="end e-wm">ذروة</div>
      <div id="ewhat" class="end e-what">دروس تقوية أونلاين لطلاب الثانوية<br>مع مدرّسين</div>
      <div class="end e-tag">${TAG.split(" ").map((w) => `<span>${w}</span>`).join(" ")}</div>
      <div id="eurl" class="end e-url">dhirwa.ae</div>
    </div>
  </div>

  <audio id="voice" class="clip" src="assets/voice.mp3" data-start="${V}" data-duration="4.9" data-track-index="5" data-volume="1"></audio>
  <audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${D}" data-track-index="6" data-volume="0.85"></audio>
${sfx.map(([n, t, v], i) => `  <audio id="fx${i}" class="clip" src="assets/sfx/${n}.mp3" data-start="${t}" data-duration="${n === "whoosh" ? 0.6 : 0.48}" data-track-index="${7 + (i % 3)}" data-volume="${v}"></audio>`).join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
const slam = (sel, t) => tl.fromTo(sel, { opacity: 0, scale: 1.22, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.2, ease: "expo.out", immediateRender: false }, t);
const punch = (sel, t, k = 1.05) => tl.fromTo(sel, { scale: k }, { scale: 1, duration: 0.35, ease: "expo.out", immediateRender: false }, t);
const cut = (from, to, t) => { tl.set(from, { opacity: 0 }, t); tl.set(to, { opacity: 1 }, t); punch(to, t, 1.06); };
const wipe = (sel, t) => tl.to(sel, { clipPath: "inset(0 0 0% 0)", duration: 0.35, ease: "power3.out" }, t);

// the live backdrop's ridges drift, slower than a breath, as on dhirwa.ae
[["#bdA", 0, 2.45], ["#bdW", ${V}, ${TE - V}], ["#bdE", ${TE}, ${D - TE}]].forEach(([id, t, d]) => {
  tl.fromTo(id + " svg:nth-of-type(1)", { x: 0 }, { x: 24, duration: d, ease: "none", immediateRender: false }, t);
  tl.fromTo(id + " svg:nth-of-type(2)", { x: 0 }, { x: -34, duration: d, ease: "none", immediateRender: false }, t);
  tl.fromTo(id + " svg:nth-of-type(3)", { x: 0 }, { x: 46, duration: d, ease: "none", immediateRender: false }, t);
});

// hook on frame 0, then the three steps in hard cuts, light and dark
punch("#h2", 0.3, 1.1);
cut("#sA", "#sB", 0.8); punch("#b1", 0.8, 1.15);
cut("#sB", "#sC", 1.35); punch("#c1", 1.35, 1.15);
cut("#sC", "#sD", 1.9); punch("#d1", 1.9, 1.15);

// what Dhirwa is, each line as it is said
cut("#sD", "#sW", ${V});
slam("#w0", ${V + W.name});
slam("#w1", ${V + W.lessons}); punch("#sW", ${V + W.lessons}, 1.02);
slam("#w2", ${V + W.students}); punch("#sW", ${V + W.students}, 1.02);
slam("#w3", ${V + W.teachers}); punch("#sW", ${V + W.teachers}, 1.03);

// end card: the mark draws, the gold point drops onto the peak, then name, what it is, tagline, address
cut("#sW", "#sE", ${TE});
tl.to(".ridge", { strokeDashoffset: 0, duration: 0.5, ease: "power3.out", stagger: 0.06 }, ${TE});
tl.fromTo("#mk circle", { y: -14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: "power2.in", immediateRender: false }, ${TE + 0.04});
wipe("#ewm", ${TE + 0.1});
wipe("#ewhat", ${TE + 0.38});
wipe("#eurl", ${TE + 0.58});
[0, 1, 2, 3, 4].forEach((i) => slam(".e-tag span:nth-child(" + (i + 1) + ")", ${TE + 0.8} + i * 0.08));

window.__timelines["main"] = tl;
tl.seek(0);
</script>
</body>
</html>
`;
writeFileSync(new URL("./reel/index.html", import.meta.url), html);
console.log("wrote reel/index.html", D, "s");
