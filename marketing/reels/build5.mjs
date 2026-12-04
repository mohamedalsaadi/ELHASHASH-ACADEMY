// Three 5-second Instagram ads (story and reel, 1080x1920) for a small paid test: a5 student, b5 parent, c5 timer.
// Too short for the spoken "what Dhirwa is" line (about 4 s alone), so they are built sound-off first: the words are on
// screen, the end card (2.1 s) carries what Dhirwa is, and the sound is the score plus effects.
// Text stays in Meta's 9:16 safe zone for Stories and Reels ads: x 120-888, y 288-1248 (top 14%, bottom 35%, the
// action buttons on the right).  Run: node build5.mjs, then python score.py a5 b5 c5, then npx hyperframes render.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";

const D = 5;
const TE = 2.9; // end card start: 2.1 s held

const head = (note) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<!-- ${note} -->
<style>
@font-face{font-family:"Reem Kufi";src:url("assets/fonts/reem-kufi-700.woff2") format("woff2");font-weight:700}
@font-face{font-family:"Plex AR";src:url("assets/fonts/plex-ar-700.woff2") format("woff2");font-weight:700}
@font-face{font-family:"Plex AR";src:url("assets/fonts/plex-ar-500.woff2") format("woff2");font-weight:500}
@font-face{font-family:"Plex AR";src:url("assets/fonts/plex-lat-700.woff2") format("woff2");font-weight:700;unicode-range:U+0000-00FF}
:root{--ground:#F5F5F7;--ink:#1D1D1F;--muted:#636366;--gold:#E8B04B;--line:#D1D1D6}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--ground)}
#root{position:absolute;inset:0;background:var(--ground);font-family:"Plex AR",sans-serif;font-weight:700}
.scene{position:absolute;inset:0;opacity:0;overflow:hidden}
.ink{background:var(--ink);color:var(--ground)}
.gr{background:var(--ground);color:var(--ink)}
.k{position:absolute;left:120px;right:192px;text-align:center;line-height:1.15;white-space:nowrap}
.hide{opacity:0}
.mut{color:var(--muted)}
.dot{display:inline-block;width:.2em;height:.2em;border-radius:50%;background:var(--gold);margin-inline-start:.08em;vertical-align:.05em}
.chip{position:absolute;left:120px;right:192px;height:200px;border-radius:40px;background:#fff;border:3px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:84px;opacity:0}
#mark{position:absolute;left:324px;top:400px;opacity:0}
#dot2{position:absolute;left:484px;top:405px;width:40px;height:40px;border-radius:50%;background:var(--gold);opacity:0}
.end{position:absolute;left:120px;right:192px;text-align:center;color:var(--ink)}
.e-wm{top:680px;font-family:"Reem Kufi",sans-serif;font-size:200px;line-height:1.1;clip-path:inset(0 0 100% 0)}
.e-what{top:925px;font-size:48px;line-height:1.3;clip-path:inset(0 0 100% 0)}
.e-tag{top:1062px;font-size:44px;line-height:1.2;color:var(--muted)}
.e-tag span{display:inline-block;opacity:0}
.e-url{top:1150px;font-size:56px;line-height:1.1;direction:ltr;clip-path:inset(0 0 100% 0)}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
  <div id="take" class="clip" data-start="0" data-duration="${D}" data-track-index="1" data-layout-allow-overflow data-layout-allow-overlap>
`;

const endCard = `
    <div id="sE" class="scene gr">
      <svg id="mark" viewBox="0 0 64 48" width="360" height="270" fill="none">
        <g stroke="#1D1D1F" stroke-width="3.2" stroke-linecap="round">
          <path class="ridge" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="M4 43C16 39 24 17 32 15C40 17 48 39 60 43"/>
          <path class="ridge" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43"/>
          <path class="ridge" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43"/>
        </g>
      </svg>
      <div id="dot2"></div>
      <div id="ewm" class="end e-wm">ذروة</div>
      <div id="ewhat" class="end e-what">دروس تقوية أونلاين لطلاب الثانوية<br>مع مدرّسين</div>
      <div class="end e-tag"><span>كل</span> <span>درس</span> <span>خطوة</span> <span>نحو</span> <span>الذروة</span></div>
      <div id="eurl" class="end e-url">dhirwa.ae</div>
    </div>
  </div>
`;

// sound: the score (assets/music.wav from score.py) and an effect on every cut and slam
const audio = (fx) =>
  `  <audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${D}" data-track-index="6" data-volume="0.9"></audio>\n` +
  fx.map(([name, t, v], i) => `  <audio id="fx${i}" class="clip" src="assets/sfx/${name}.mp3" data-start="${t}" data-duration="${name === "whoosh" ? 0.6 : 0.48}" data-track-index="${7 + (i % 3)}" data-volume="${v}"></audio>`).join("\n") +
  "\n</div>\n";

const tlHead = `<script>
const tl = gsap.timeline({ paused: true });
const slam = (sel, t) => tl.fromTo(sel, { opacity: 0, scale: 1.22, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.2, ease: "expo.out", immediateRender: false }, t);
const punch = (sel, t, k = 1.05) => tl.fromTo(sel, { scale: k }, { scale: 1, duration: 0.35, ease: "expo.out", immediateRender: false }, t);
const cut = (from, to, t) => { tl.set(from, { opacity: 0 }, t); tl.set(to, { opacity: 1 }, t); punch(to, t, 1.06); };
const wipe = (sel, t) => tl.to(sel, { clipPath: "inset(0 0 0% 0)", duration: 0.35, ease: "power3.out" }, t);
`;

// the end card lands in 1 s, then holds: mark draws, gold point drops on the peak, name, what it is, address, tagline
const endTl = (dropDot = true) => `
tl.set("#mark", { opacity: 1 }, ${TE});
tl.to(".ridge", { strokeDashoffset: 0, duration: 0.5, ease: "power3.out", stagger: 0.06 }, ${TE});
${dropDot ? `tl.set("#dot2", { opacity: 1 }, ${TE + 0.02});
tl.fromTo("#dot2", { y: -500 }, { y: 0, duration: 0.22, ease: "power2.in", immediateRender: false }, ${TE + 0.02});
tl.to("#dot2", { scaleY: 0.7, scaleX: 1.25, duration: 0.06 }, ${TE + 0.24});
tl.to("#dot2", { scaleY: 1, scaleX: 1, duration: 0.3, ease: "back.out(3)" }, ${TE + 0.3});` : ""}
wipe("#ewm", ${TE + 0.08});
wipe("#ewhat", ${TE + 0.35});
wipe("#eurl", ${TE + 0.55});
[0, 1, 2, 3, 4].forEach((i) => slam(".e-tag span:nth-child(" + (i + 1) + ")", ${TE + 0.75} + i * 0.08));

window.__timelines["main"] = tl;
tl.seek(0);
</script>
</body>
</html>
`;

const endFx = [["whoosh", TE, 0.5], ["pop", TE + 0.26, 0.5]];

const ads = {
  // A · student: the night before. Frame 0 is the panic, three real features answer it, the end card says what Dhirwa is.
  a5: {
    note: "Ad a5, 5 s, student: «الامتحان بكرة؟» then lesson, questions, timed exam, then the end card.",
    body: `
    <div id="sA" class="scene ink" style="opacity:1">
      <div id="h1" class="k" style="top:470px;font-size:200px">الامتحان</div>
      <div id="h2" class="k" style="top:720px;font-size:240px">بكرة؟</div>
    </div>
    <div id="sB" class="scene gr">
      <div id="b0" class="k mut hide" style="top:330px;font-size:84px">لا تحاتي</div>
      <div id="c1" class="chip" style="top:520px">درس فيديو</div>
      <div id="c2" class="chip" style="top:760px">أسئلة بعد كل درس</div>
      <div id="c3" class="chip" style="top:1000px;border-color:var(--gold)">اختبار بوقت<span class="dot"></span></div>
    </div>`,
    tl: `
punch("#h1", 0.0, 1.0); punch("#h2", 0.35, 1.12);
cut("#sA", "#sB", 0.95);
slam("#b0", 0.95);
slam("#c1", 1.3); slam("#c2", 1.75); slam("#c3", 2.2); punch("#sB", 2.2, 1.03);
cut("#sB", "#sE", ${TE});`,
    fx: [["pop", 0.35, 0.45], ["whoosh", 0.95, 0.45], ["pop", 1.3, 0.45], ["pop", 1.75, 0.45], ["pop", 2.2, 0.5]],
  },

  // B · parent: "he says he studied". The answer is the parent view, with a sample number labelled as one.
  b5: {
    note: "Ad b5, 5 s, parent: «ولدك يقول: ذاكرت» then the parent view's real field with a sample number, then the end card.",
    body: `
    <div id="sA" class="scene gr" style="opacity:1">
      <div id="h1" class="k mut" style="top:430px;font-size:96px">ولدك يقول:</div>
      <div id="h2" class="k" style="top:600px;font-size:240px">ذاكرت!</div>
    </div>
    <div id="sB" class="scene ink">
      <div id="b1" class="k hide" style="top:330px;font-size:110px">لا تخمّن.</div>
      <div id="b2" class="k hide" style="top:480px;font-size:110px">شوفها بالأرقام<span class="dot"></span></div>
      <div id="card" class="hide" style="position:absolute;left:150px;right:222px;top:700px;height:500px;border-radius:44px;background:#2C2C2E;text-align:center">
        <div style="margin-top:56px;font-size:46px;font-weight:500;color:#A1A1A6">الدروس المكتملة هذا الأسبوع</div>
        <div id="num" style="font-size:230px;line-height:1.1;direction:ltr">0</div>
        <div style="font-size:34px;font-weight:500;color:#A1A1A6">مثال توضيحي</div>
      </div>
    </div>`,
    tl: `
punch("#h1", 0.0, 1.0); punch("#h2", 0.3, 1.12);
cut("#sA", "#sB", 1.0);
slam("#b1", 1.0); slam("#b2", 1.4);
slam("#card", 1.75);
const n = { v: 0 };
tl.to(n, { v: 12, duration: 0.8, ease: "power2.out", snap: { v: 1 }, onUpdate: () => { document.getElementById("num").textContent = n.v; } }, 1.85);
cut("#sB", "#sE", ${TE});`,
    fx: [["pop", 0.3, 0.45], ["whoosh", 1.0, 0.45], ["pop", 1.4, 0.45], ["pop", 1.75, 0.5]],
  },

  // C · the timer: a gold ring counts 5, 4, 3 while the three steps land; then it shrinks into the gold point of the mark.
  c5: {
    note: "Ad c5, 5 s, timer: «جاهز للاختبار؟» a gold ring counts down over lesson, questions, timed exam, then shrinks into the mark's gold point.",
    body: `
    <div id="sA" class="scene ink" style="opacity:1">
      <div id="q" class="k" style="top:760px;font-size:120px">جاهز للاختبار؟</div>
      <div id="w1" class="k hide" style="top:760px;font-size:150px">درس.</div>
      <div id="w2" class="k hide" style="top:760px;font-size:150px">أسئلة.</div>
      <div id="w3" class="k hide" style="top:760px;font-size:150px">اختبار بوقت<span class="dot"></span></div>
    </div>
    <div id="timer" style="position:absolute;z-index:5;left:374px;top:330px;width:260px;height:260px">
      <svg viewBox="0 0 100 100" width="260" height="260" style="position:absolute;inset:0;transform:rotate(-90deg)"><circle id="ring" cx="50" cy="50" r="45" fill="none" stroke="#E8B04B" stroke-width="7" stroke-dasharray="282.74" stroke-dashoffset="0"/></svg>
      <div id="t5" class="tn" style="position:absolute;inset:0;display:grid;place-items:center;font-size:130px;color:#F5F5F7;direction:ltr">5</div>
      <div id="t4" class="tn hide" style="position:absolute;inset:0;display:grid;place-items:center;font-size:130px;color:#F5F5F7;direction:ltr">4</div>
      <div id="t3" class="tn hide" style="position:absolute;inset:0;display:grid;place-items:center;font-size:130px;color:#F5F5F7;direction:ltr">3</div>
    </div>`,
    tl: `
tl.to("#ring", { attr: { "stroke-dashoffset": 169.6 }, duration: ${TE}, ease: "none" }, 0);
tl.set("#t5", { opacity: 0 }, 1.0); tl.set("#t4", { opacity: 1 }, 1.0);
tl.set("#t4", { opacity: 0 }, 2.0); tl.set("#t3", { opacity: 1 }, 2.0);
punch("#timer", 1.0, 1.08); punch("#timer", 2.0, 1.08);
tl.set("#q", { opacity: 0 }, 0.9); slam("#w1", 0.9);
tl.set("#w1", { opacity: 0 }, 1.5); slam("#w2", 1.5);
tl.set("#w2", { opacity: 0 }, 2.1); slam("#w3", 2.1); punch("#sA", 2.1, 1.04);
cut("#sA", "#sE", ${TE});
// the ring collapses into the gold point on the peak (centre 504,460 -> 504,425)
tl.set(".tn", { opacity: 0 }, ${TE});
tl.to("#timer", { scale: 0.154, y: -35, duration: 0.3, ease: "power3.in" }, ${TE});
tl.set("#timer", { opacity: 0 }, ${TE + 0.3}); tl.set("#dot2", { opacity: 1 }, ${TE + 0.3});
tl.fromTo("#dot2", { scale: 1.4 }, { scale: 1, duration: 0.3, ease: "back.out(3)", immediateRender: false }, ${TE + 0.3});`,
    dropDot: false,
    fx: [["tick", 0.0, 0.4], ["tick", 1.0, 0.4], ["tick", 2.0, 0.4], ["pop", 0.9, 0.4], ["pop", 1.5, 0.4], ["pop", 2.1, 0.5]],
  },
};

for (const [key, ad] of Object.entries(ads)) {
  mkdirSync(`${key}/assets`, { recursive: true });
  cpSync("t/assets/fonts", `${key}/assets/fonts`, { recursive: true });
  cpSync("t/assets/sfx", `${key}/assets/sfx`, { recursive: true });
  cpSync("t/hyperframes.json", `${key}/hyperframes.json`);
  const fx = [...ad.fx, ...(key === "c5" ? [["whoosh", TE, 0.5], ["pop", TE + 0.3, 0.5]] : endFx)];
  const html =
    head(ad.note) + ad.body + endCard + (ad.after ?? "") + "\n" + audio(fx) + tlHead + ad.tl + endTl(ad.dropDot ?? true);
  writeFileSync(`${key}/index.html`, html);
  console.log("wrote", key);
}
