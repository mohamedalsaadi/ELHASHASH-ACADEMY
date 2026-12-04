// Dhirwa Instagram kit: profile picture, highlight covers, the first nine posts and a profile preview.
// Run from the repo root: node marketing/instagram/build.mjs  (PNGs land in marketing/instagram/out)
// Colours and geometry copy src/app/tokens.css and src/app/brand-svg.ts ("First light").
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "out");
const GOLD = "#E8B04B";
const SNOW = "#EEF2F8";
const INK = "#0E1A2B";

// The mark (brand-svg.ts): three ridges and the gold point.
const RIDGES = [
  "M4 43C16 39 24 17 32 15C40 17 48 39 60 43",
  "M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43",
  "M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43",
];
const mark = (w, ridge = "currentColor") =>
  `<svg width="${w}" height="${(w * 48) / 64}" viewBox="0 0 64 48" fill="none"><g stroke="${ridge}" stroke-width="3.2" stroke-linecap="round">${RIDGES.map((d) => `<path d="${d}"/>`).join("")}</g><circle cx="32" cy="6.5" r="3.6" fill="${GOLD}"/></svg>`;
const wordmark = (h) =>
  `<div class="wm" style="gap:${h * 0.28}px">${mark(h * 1.3)}<span style="font-size:${h}px">ذروة</span></div>`;

// The site's ridge (Ridge.tsx, 1440 x 360), and its start-side half from the foot to the peak for points on the climb.
const RIDGE = "M0 306C140 300 240 268 340 262C430 257 470 240 540 196C610 152 660 78 720 70C780 78 830 152 900 196C970 240 1010 262 1100 268C1200 275 1300 300 1440 306";
const CLIMB = "M1440 306C1300 300 1200 275 1100 268C1010 262 970 240 900 196C830 152 780 78 720 70";
const STATIONS = [0.42, 0.62, 0.81, 1];

/** Ridge across the bottom. sun: true = the point risen over the peak with its glow. at: a fraction of the climb for
 *  the point. stations: draw the four step rings. */
function ridge({ w = 1600, bottom = 120, sun = false, at = null, stations = false } = {}) {
  const h = w / 4;
  const rings = stations ? STATIONS.map((f) => `<circle data-f="${f}" r="11" class="ring"/>`).join("") : "";
  return `<div class="ground" style="height:${bottom + 2}px"></div>
  <svg data-ridge viewBox="0 0 1440 360" width="${w}" height="${h}" style="position:absolute;left:${(1080 - w) / 2}px;bottom:${bottom}px;overflow:visible" fill="none">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="${GOLD}" stop-opacity=".55"/><stop offset=".45" stop-color="${GOLD}" stop-opacity=".16"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient></defs>
    ${sun ? `<circle cx="720" cy="70" r="230" fill="url(#glow)"/>` : ""}
    <path d="${RIDGE}V${360 + bottom * (1440 / w) + 4}H0Z" fill="var(--ground)"/>
    <path d="${RIDGE}" stroke="var(--ink)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
    <path data-climb d="${CLIMB}" stroke="none"/>
    ${rings}
    ${sun ? `<circle cx="720" cy="26" r="17" fill="${GOLD}"/>` : ""}
    ${at !== null ? `<circle data-f="${at}" r="15" fill="${GOLD}"/>` : ""}
  </svg>`;
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Alexandria:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@700&display=block');
*{margin:0;padding:0;box-sizing:border-box}
html{overflow:clip}
body{overflow:clip;direction:rtl;font-family:'IBM Plex Sans Arabic',sans-serif;position:relative;color:var(--ink);-webkit-font-smoothing:antialiased}
.light{--ground:#F4F7FB;--ink:#0E1A2B;--muted:#4D5B72;--hair:#DCE3EC;--surface:#FFFFFF;--raised:#E9EEF5}
.dark{--ground:#070B14;--ink:#EEF2F8;--muted:#A3B0C7;--hair:#222E45;--surface:#10182A;--raised:#1A2438}
.light.sky{background:linear-gradient(180deg,#D7E6F8,#ECF1F9 55%,#FBEBCF)}
.light.dawn{background:linear-gradient(180deg,#E6EDF9,#FBEEDD 55%,#FADBA3)}
.dark.sky{background:linear-gradient(180deg,#050812,#0C1530 55%,#1F1D3A)}
.dark.dawn{background:linear-gradient(180deg,#0A1024,#241C3A 55%,#4A3128)}
.ground{position:absolute;inset-inline:0;bottom:0;background:var(--ground)}
.ring{fill:var(--ground);stroke:var(--muted);stroke-width:3;vector-effect:non-scaling-stroke}
.wm{display:flex;align-items:center;color:var(--ink)}
.wm span{font-family:'Reem Kufi';font-weight:700;line-height:1}
.pad{position:absolute;inset-inline:96px}
h1{font-family:Alexandria;font-weight:700;line-height:1.3;text-wrap:balance}
.lede{font-size:42px;line-height:1.7;color:var(--muted);font-weight:500;text-wrap:pretty}
.url{position:absolute;bottom:44px;inset-inline:0;text-align:center;font-size:36px;font-weight:600;letter-spacing:.02em;direction:ltr}
.num{font-family:Alexandria;font-weight:700;font-variant-numeric:tabular-nums;line-height:1}
.chip{display:inline-flex;align-items:center;gap:14px;border:2px solid var(--hair);border-radius:999px;padding:10px 26px;font-size:32px;font-weight:600;color:var(--ink);background:var(--surface)}
.dot{width:16px;height:16px;border-radius:50%}
.card{background:var(--surface);border:2px solid var(--hair);border-radius:36px;padding:44px 48px;box-shadow:0 2px 4px rgba(14,26,43,.04),0 18px 40px -18px rgba(14,26,43,.18)}
.dark .card{box-shadow:none}
.sample{display:inline-block;border:2px dashed var(--muted);border-radius:999px;padding:4px 20px;font-size:26px;font-weight:600;color:var(--muted)}
.row{display:flex;justify-content:space-between;align-items:baseline;padding:22px 0;border-top:2px solid var(--hair);font-size:34px}
.row:first-of-type{border-top:0}
.row b{font-family:Alexandria;font-weight:700;font-size:44px;font-variant-numeric:tabular-nums}
.step{display:flex;gap:30px;align-items:center;font-size:44px;font-weight:600;line-height:1.4}
.step i{flex:none;width:76px;height:76px;border-radius:50%;border:3px solid var(--ink);display:grid;place-items:center;font-style:normal;font-family:Alexandria;font-size:36px}
`;

const FIT = `<script>
document.querySelectorAll('svg[data-ridge]').forEach(s=>{const p=s.querySelector('[data-climb]');const L=p.getTotalLength();
s.querySelectorAll('[data-f]').forEach(c=>{const q=p.getPointAtLength(L*+c.dataset.f);c.setAttribute('cx',q.x);c.setAttribute('cy',q.y)})});
</script>`;

const page = (w, h, cls, body) =>
  `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${CSS}html,body{width:${w}px;height:${h}px}</style></head><body class="${cls}">${body}${FIT}</body></html>`;

const W = 1080, H = 1350; // 4:5 feed post
const post = (cls, body) => ({ w: W, h: H, html: page(W, H, cls, body) });

// ---------- Posts, in posting order (the grid shows the last one first) ----------
const posts = {};

posts["01-intro"] = post("light dawn", `
  <div class="pad" style="top:110px;display:flex;justify-content:center">${wordmark(84)}</div>
  <div class="pad" style="top:300px;text-align:center">
    <h1 style="font-size:80px">دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين</h1>
    <p class="lede" style="margin-top:44px">شرح بالفيديو · أسئلة بعد كل درس · اختبار بوقت</p>
  </div>
  ${ridge({ sun: true })}
  <div class="url">dhirwa.ae</div>`);

const HOW = [
  ["درس فيديو مع مدرّسك", "شرح واضح من مدرّس الدورة، خطوة بخطوة."],
  ["أسئلة بعد كل درس", "تتأكد إنك فهمت قبل ما تكمل."],
  ["اختبار بوقت", "تتدرّب على جو الامتحان قبل يومه."],
  ["تقدّمك بالأرقام", "تعرف وين وصلت، بالضبط."],
];
posts["02-how-1"] = post("dark sky", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:300px">
    <h1 style="font-size:112px">كيف تذاكر على ذروة؟</h1>
    <p class="lede" style="margin-top:36px">٤ خطوات، من أول درس إلى الذروة.</p>
  </div>
  ${ridge({ bottom: 110, at: 0.2, stations: true })}
  <div class="url" style="color:var(--muted)">اسحب للخطوات</div>`);
HOW.forEach(([t, d], i) => {
  posts[`02-how-${i + 2}`] = post("dark sky", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:240px">
    <div class="num" style="font-size:150px">0${i + 1}</div>
    <h1 style="font-size:96px;margin-top:30px">${t}</h1>
    <p class="lede" style="margin-top:28px">${d}</p>
  </div>
  ${ridge({ bottom: 110, at: i === 3 ? null : STATIONS[i], stations: true, sun: i === 3 })}
  <div class="url">dhirwa.ae</div>`);
});

posts["03-parents"] = post("light sky", `
  <div class="pad" style="top:100px">${wordmark(52)}</div>
  <div class="pad" style="top:220px">
    <h1 style="font-size:80px">تابع تقدّم أبنائك بالأرقام، مو بالتخمين</h1>
    <p class="lede" style="margin-top:22px;font-size:38px">لوحة ولي الأمر في ذروة تعرض لك كل شي في مكان واحد.</p>
  </div>
  <div class="pad card" style="top:720px">
    <span class="sample">مثال توضيحي</span>
    <div style="margin-top:18px">
      <div class="row"><span>الدورات النشطة</span><b>1</b></div>
      <div class="row"><span>الدروس المكتملة هذا الأسبوع</span><b>4</b></div>
      <div class="row"><span>الدروس التي فُتحت هذا الشهر</span><b>11</b></div>
    </div>
  </div>
  <div class="url" style="bottom:56px">dhirwa.ae</div>`);

posts["04-course"] = post("dark sky", `
  <div class="pad" style="top:100px;display:flex;justify-content:space-between;align-items:center">
    ${wordmark(52)}
    <span class="chip"><span class="dot" style="background:#1F6FD1"></span>الإمارات</span>
  </div>
  <div class="pad" style="top:250px">
    <p class="lede" style="color:var(--ink);font-size:40px;font-weight:600">الثاني عشر متقدّم · الفصل الأول</p>
    <h1 style="font-size:92px;margin-top:10px">هيكل امتحان الرياضيات، محلول سؤال سؤال</h1>
  </div>
  <div class="pad" style="top:720px;display:flex;gap:28px">
    ${[["26", "سؤال"], ["4", "فيديوهات"], ["1", "ملف شرح"]].map(([n, l]) => `<div class="card" style="flex:1;padding:36px 30px;text-align:center"><div class="num" style="font-size:120px">${n}</div><div style="font-size:34px;color:var(--muted);margin-top:14px;font-weight:600">${l}</div></div>`).join("")}
  </div>
  <div class="pad" style="top:1065px">
    <p style="font-size:40px;font-weight:600">مع الأستاذ سيّد الحشّاش</p>
    <p class="lede" style="font-size:34px">30 سنة تدريس رياضيات</p>
  </div>
  <div class="url" style="bottom:52px;inset-inline:96px;text-align:start;direction:rtl;font-size:34px;color:var(--muted)">الدورة مفتوحة الآن على <span style="color:var(--ink)">dhirwa.ae</span></div>`);

const TIPS = [
  ["حل أسئلة بعد الدرس مباشرة", "لما تسترجع المعلومة بنفسك، تثبت أكثر من إعادة القراءة."],
  ["راجع على فترات، مو مرة وحدة", "مراجعة قصيرة بعد يوم، وبعدها بعد أسبوع، أقوى من سهرة كاملة قبل الامتحان."],
  ["تدرّب بوقت الامتحان", "حل نموذج كامل بنفس الوقت، عشان يوم الامتحان يكون مألوف."],
];
posts["05-tips-1"] = post("light sky", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:330px">
    <h1 style="font-size:124px">٣ عادات تفرق قبل الامتحان</h1>
  </div>
  ${ridge({ w: 1800, bottom: 150, at: 0.2, stations: false })}
  <div class="url" style="color:var(--muted)">اسحب للعادات</div>`);
TIPS.forEach(([t, d], i) => {
  posts[`05-tips-${i + 2}`] = post("light sky", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:300px">
    <div class="num" style="font-size:220px">${i + 1}</div>
    <h1 style="font-size:92px;margin-top:30px">${t}</h1>
    <p class="lede" style="margin-top:28px">${d}</p>
  </div>
  <div class="url" style="color:var(--muted)">dhirwa.ae</div>`);
});
posts["05-tips-5"] = post("light dawn", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:290px">
    <h1 style="font-size:84px">وهذا اللي تلقاه في ذروة</h1>
    <div style="margin-top:48px;display:grid;gap:26px">
      <div class="step"><i>1</i>أسئلة بعد كل درس</div>
      <div class="step"><i>2</i>مراجعة على فترات</div>
      <div class="step"><i>3</i>اختبار بوقت</div>
    </div>
  </div>
  ${ridge({ sun: true })}
  <div class="url">dhirwa.ae</div>`);

posts["06-tagline"] = post("dark dawn", `
  <div class="pad" style="top:120px;display:flex;justify-content:center">${wordmark(64)}</div>
  <div class="pad" style="top:400px;text-align:center">
    <h1 style="font-size:132px;line-height:1.25">كل درس خطوة نحو الذروة</h1>
  </div>
  ${ridge({ sun: true, bottom: 130 })}
  <div class="url">dhirwa.ae</div>`);

posts["07-ask"] = post("light sky", `
  <div class="pad" style="top:100px">${wordmark(52)}</div>
  <div class="pad" style="top:220px">
    <h1 style="font-size:86px">وقفت عند سؤال؟ اسأل مدرّسك من صفحة الدرس</h1>
  </div>
  <div class="pad card" style="top:660px">
    <span class="sample">مثال توضيحي</span>
    <p style="font-size:30px;color:var(--muted);margin-top:26px;font-weight:600">سؤالك</p>
    <p style="font-size:40px;margin-top:6px;font-weight:500">ليش نشتق أول، وبعدين نعوّض؟</p>
    <div style="margin-top:30px;padding-top:26px;border-top:2px solid var(--hair)">
      <p style="font-size:30px;color:var(--muted);font-weight:600">ردّ المدرّس</p>
      <p style="font-size:38px;margin-top:6px;line-height:1.6">لأننا نبغى الميل عند النقطة: نشتق الدالة، ثم نعوّض بقيمة x.</p>
    </div>
  </div>
  <div class="url" style="bottom:56px">dhirwa.ae</div>`);

posts["08-teach"] = post("dark sky", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:300px">
    <h1 style="font-size:104px">مدرّس ثانوي؟ درّس على ذروة</h1>
    <p class="lede" style="margin-top:36px">ارفع دروسك، وتابع طلابك، وذروة تتكفّل بالموقع والدفع.</p>
  </div>
  ${ridge({ w: 1800, bottom: 150, at: 0.62 })}
  <div class="url">قدّم طلبك: dhirwa.ae/teach</div>`);

posts["09-start"] = post("light dawn", `
  <div class="pad" style="top:110px">${wordmark(56)}</div>
  <div class="pad" style="top:290px">
    <h1 style="font-size:100px;white-space:nowrap">ابدأ في ٣ خطوات</h1>
    <div style="margin-top:52px;display:grid;gap:26px">
      <div class="step"><i>1</i>أنشئ حسابك على dhirwa.ae</div>
      <div class="step"><i>2</i>اختار دورتك، بالشهر أو بالترم</div>
      <div class="step"><i>3</i>ابدأ أول درس اليوم</div>
    </div>
  </div>
  ${ridge({ sun: true })}
  <div class="url">dhirwa.ae</div>`);

// ---------- Profile picture and highlight covers (night, the point above each icon) ----------
const NIGHT_BG = "background:radial-gradient(circle at 50% 50%,#0C1530,#050812 72%)";
const profile = {
  w: 1080, h: 1080,
  html: page(1080, 1080, "dark", `<div style="position:absolute;inset:0;${NIGHT_BG};display:grid;place-items:center;color:${SNOW}"><div style="margin-top:-24px">${mark(660, SNOW)}</div></div>`),
};

const ICONS = {
  "01-start": null, // the mark
  "02-courses": `<rect x="8" y="18" width="48" height="34" rx="7"/><path d="M28 28.5v13l11-6.5z"/>`,
  "03-how": `<path d="M8 54H20V44H32V34H44V24H56"/>`,
  "04-teachers": `<circle cx="32" cy="27" r="8.5"/><path d="M15 56C15 45 22 40 32 40C42 40 49 45 49 56"/>`,
  "05-parents": `<circle cx="23" cy="25" r="7.5"/><path d="M8 56C8 45 14 40 23 40C28 40 31.5 41.5 34 44"/><circle cx="44" cy="35" r="6"/><path d="M33 56C33 49.5 37.5 46 44 46C50.5 46 55 49.5 55 56"/>`,
  "06-tips": `<path d="M32 24C26 19.5 17 18.5 8 20V52C17 50.5 26 51.5 32 56C38 51.5 47 50.5 56 52V20C47 18.5 38 19.5 32 24Z"/><path d="M32 24V56"/>`,
  "07-faq": `<path d="M22 24C22 17.5 26.5 13 32.5 13C38.5 13 43 17 43 22.5C43 29.5 32.5 31 32.5 40"/>`,
  "08-teach": `<rect x="8" y="13" width="48" height="33" rx="5"/><path d="M16 39C22 37.5 26 28 32 27C38 28 42 37.5 48 39"/><path d="M26 56L30 46M38 56L34 46"/>`,
};
const POINT = { "02-courses": [32, 8], "03-how": [50, 14.5], "04-teachers": [32, 8], "05-parents": [44, 19], "06-tips": [32, 9], "07-faq": [32.5, 51], "08-teach": [32, 19.5] };
const highlights = Object.fromEntries(Object.entries(ICONS).map(([k, d]) => {
  const icon = d
    ? `<svg width="420" height="420" viewBox="0 0 64 64" fill="none"><g stroke="${SNOW}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}</g><circle cx="${POINT[k][0]}" cy="${POINT[k][1]}" r="${k === "07-faq" ? 4.2 : 3.8}" fill="${GOLD}"/></svg>`
    : mark(480, SNOW);
  return [k, { w: 1080, h: 1920, html: page(1080, 1920, "dark", `<div style="position:absolute;inset:0;${NIGHT_BG};display:grid;place-items:center">${icon}</div>`) }];
}));

const HL_NAMES = ["ابدأ هنا", "الدورات", "كيف تذاكر", "المدرسون", "أولياء الأمور", "نصائح", "أسئلة", "درّس معنا"];
const BIO = ["دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين", "شرح بالفيديو، أسئلة بعد كل درس، واختبار بوقت", "الخليج ومصر", "كل درس خطوة نحو الذروة"];

// ---------- Render ----------
const browser = await chromium.launch();
const pg = await browser.newPage();
async function shot(job, file) {
  mkdirSync(dirname(file), { recursive: true });
  await pg.setViewportSize({ width: job.w, height: job.h });
  await pg.setContent(job.html, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: file });
}
await shot(profile, join(OUT, "profile", "profile-picture.png"));
for (const [k, j] of Object.entries(highlights)) await shot(j, join(OUT, "highlights", `${k}.png`));
for (const [k, j] of Object.entries(posts)) await shot(j, join(OUT, "posts", `${k}.png`));

// Profile preview: how the page reads once all nine posts are up (newest first, grid cropped to 3:4).
const uri = (f) => `data:image/png;base64,${readFileSync(join(OUT, f)).toString("base64")}`;
const covers = Object.keys(posts).filter((k) => !/-(?:[2-9])$/.test(k)).reverse();
const preview = page(1080, 2460, "light", `
  <div style="position:absolute;inset:0;background:#fff;color:#0E1A2B;padding:60px 48px">
    <div style="display:flex;align-items:center;gap:56px">
      <img src="${uri("profile/profile-picture.png")}" style="width:250px;height:250px;border-radius:50%">
      <div style="font-size:40px;font-weight:700;direction:ltr">dhirwa</div>
    </div>
    <div style="margin-top:34px;font-size:34px;line-height:1.55">
      <div style="font-weight:700">ذروة | دروس تقوية أونلاين للثانوية</div>
      <div style="color:#4D5B72;font-size:30px">موقع تعليمي</div>
      ${BIO.map((l) => `<div>${l}</div>`).join("")}
      <div style="color:#1F4E8C;font-weight:600;direction:ltr;text-align:right">dhirwa.ae</div>
    </div>
    <div style="display:flex;gap:30px;margin-top:44px;overflow:hidden">
      ${Object.keys(highlights).slice(0, 6).map((k, i) => `<div style="flex:none;width:150px;text-align:center"><div style="width:150px;height:150px;border-radius:50%;padding:6px;border:3px solid #DCE3EC"><div style="width:100%;height:100%;border-radius:50%;background:url(${uri(`highlights/${k}.png`)}) center/cover"></div></div><div style="font-size:24px;margin-top:10px;white-space:nowrap">${HL_NAMES[i]}</div></div>`).join("")}
    </div>
    <div style="margin:44px -48px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:4px">
      ${covers.map((k) => `<img src="${uri(`posts/${k}.png`)}" style="display:block;width:100%;aspect-ratio:3/4;object-fit:cover">`).join("")}
    </div>
  </div>`);
await shot({ w: 1080, h: 2460, html: preview }, join(OUT, "preview.png"));
await browser.close();
console.log("done", Object.keys(posts).length, "post images,", Object.keys(highlights).length, "covers");
