// Captures the live pages for reel BS at the same size as reel S (540 px phone, 2x), then prints where each landmark
// sits (CSS px) so the crops can be cut.   node bs/capture.mjs   (run from marketing/reels)
// Before each shot: the referral popup is closed; the biology cover is scaled from its top so its bottom bar (the
// teacher's personal WhatsApp number) is out of frame; on the course page the price row and plan sections are hidden
// (ads show no prices).
import { chromium } from "playwright";
const pages = {
  home: "https://dhirwa.ae/ar",
  teacher: "https://dhirwa.ae/ar/teachers/cmw073gnn000008l0wtzhnx04",
  course: "https://dhirwa.ae/ar/courses/ae-12-biology",
};
const marks = ["تعلّم مع معلمين", "الأحياء، الصف الثاني عشر متقدم", "الوحدات", "الجزء الاول", "الجزء الثاني", "الجزء الثالث", "ملف الشرح", "معلم الدورة", "الدورات", "د.إ.", "يبدأ من", "اختر خطتك", "باقات أخرى", "مراجعة هيكل الرياضيات"];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 540, height: 1170 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce", locale: "ar" });
for (const [name, url] of Object.entries(pages)) {
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: "networkidle" });
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await p.waitForTimeout(800);
  for (const d of await p.locator('[role="dialog"], dialog[open]').all()) {
    const x = d.getByRole("button", { name: /إغلاق|close/i }).first();
    if (await x.count()) await x.click(); else await p.keyboard.press("Escape");
  }
  await p.evaluate(() => {
    for (const img of document.querySelectorAll('img[src*="cmwivyo2u000108lb4ukelapa"], img[srcset*="cmwivyo2u000108lb4ukelapa"]')) {
      img.style.transition = "none"; img.style.transformOrigin = "50% 0"; img.style.transform = "scale(1.18)";
      img.parentElement.style.overflow = "hidden";
    }
    // course cards: hide the access and price lines ("وصول لمدة … / 300 د.إ.")
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), hits = [];
    for (let n; (n = w.nextNode()); ) if (n.textContent.includes("د.إ.")) hits.push(n.parentElement);
    for (let el of hits) {
      while (el.parentElement && !el.parentElement.textContent.includes("وصول") && el.parentElement.getBoundingClientRect().height < 150) el = el.parentElement;
      if (el.parentElement?.textContent.includes("وصول") && el.parentElement.getBoundingClientRect().height < 150) el = el.parentElement;
      el.style.display = "none";
    }
    if (location.pathname.includes("/courses/")) {
      const hide = (re) => { for (const el of document.querySelectorAll("section, div, p")) if (re.test(el.textContent) && el.children.length && el.textContent.length < 200 && el.getBoundingClientRect().height < 400) { el.style.display = "none"; return; } };
      hide(/يبدأ من/);
      for (const h of document.querySelectorAll("h2, h3")) if (/اختر خطتك|باقات أخرى/.test(h.textContent)) (h.closest("section") || h.parentElement).style.display = "none";
    }
  });
  await p.waitForTimeout(600);
  await p.screenshot({ path: `bs/assets/site/${name}.png`, fullPage: true });
  const at = await p.evaluate((marks) => {
    const out = {};
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); ) for (const m of marks) if (n.textContent.includes(m)) {
      const r = n.parentElement.getBoundingClientRect(); if (!r.height) continue;
      (out[m] ||= []).push(Math.round(r.top + scrollY));
    }
    return out;
  }, marks);
  console.log(name, await p.evaluate(() => document.body.scrollHeight), JSON.stringify(at));
  await p.close();
}
await b.close();
