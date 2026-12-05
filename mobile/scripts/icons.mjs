// Renders the brand mark (src/app/brand-svg.ts: ink ridges, gold summit) into the source PNGs @capacitor/assets expects.
import sharp from "sharp";

const RIDGES = [
  "M4 43C16 39 24 17 32 15C40 17 48 39 60 43",
  "M14 43C22 39 27 25 32 23.5C37 25 42 39 50 43",
  "M24 43C28 40 30 32.5 32 31.5C34 32.5 36 40 40 43",
];
const PAPER = "#F5F5F7", NIGHT = "#000000", INK = "#1D1D1F", SNOW = "#F5F5F7", GOLD = "#E8B04B";

// The 64 x 48 mark drawn `w` wide, centred on a `size` square.
const svg = (size, w, ridge, bg, dot = GOLD) => {
  const h = (w * 48) / 64, x = (size - w) / 2, y = (size - h) / 2, s = w / 64;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}<g transform="translate(${x} ${y}) scale(${s})" fill="none"><g stroke="${ridge}" stroke-width="3.2" stroke-linecap="round">${RIDGES.map((d) => `<path d="${d}"/>`).join("")}</g><circle cx="32" cy="6.5" r="3.6" fill="${dot}"/></g></svg>`);
};
const out = (buf, file) => sharp(buf).png().toFile(`assets/${file}`);

// Same proportion as the site's apple-icon (128 of 180); the adaptive foreground keeps the mark inside the 66% safe zone.
await out(svg(1024, 728, INK, PAPER), "icon-only.png");
// @capacitor/assets writes adaptive icons as <inset 16.7%> over @mipmap/ic_launcher_foreground and
// @mipmap/ic_launcher_background, so both layers must exist as images (a colour flag does not fill the background).
// 760 keeps the mark's feet inside the 66 dp safe circle after that inset.
await out(svg(1024, 760, INK, null), "icon-foreground.png");
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: PAPER } }).png().toFile("assets/icon-background.png");
await out(svg(512, 364, INK, PAPER), "play-icon-512.png"); // Play Console listing icon
await out(svg(2732, 640, INK, PAPER), "splash.png");
await out(svg(2732, 640, SNOW, NIGHT), "splash-dark.png");
console.log("assets/ written");

// Android status-bar icon: white mark on transparent (Android tints it), 24 dp at each density.
const densities = { mdpi: 24, hdpi: 36, xhdpi: 48, xxhdpi: 72, xxxhdpi: 96 };
for (const [d, px] of Object.entries(densities)) {
  await sharp(svg(px, px * 0.92, "#FFFFFF", null, "#FFFFFF")).png().toFile(`android/app/src/main/res/drawable-${d}/ic_stat_dhirwa.png`);
}
console.log("android notification icon written");
