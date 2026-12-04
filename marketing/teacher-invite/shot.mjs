import { createRequire } from "node:module";
const { chromium } = createRequire("C:/Users/sw-os/Documents/ELHASHASH ACADEMY/package.json")("playwright");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 640, height: 900 } });
for (const l of ["ar", "en"]) {
  await p.goto("file:///" + process.cwd().replace(/\\/g, "/") + "/invite-" + l + ".html");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: "invite-" + l + ".png", fullPage: true });
}
await b.close();
