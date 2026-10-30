// Generates PWA icons (receipt + ₹€ mark) into public/. Run: node scripts/gen-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const BG = "#070707", CARD = "#fbfaf8", INK = "#0a0a0a";
// pad = fraction of canvas kept as safe margin (maskable needs ~10%+ each side)
function svg(size, pad, rounded) {
  const s = size, w = s * (1 - pad * 2) * 0.62, h = s * (1 - pad * 2) * 0.78;
  const x = (s - w) / 2, y = (s - h) / 2, r = w / 14, n = 7, step = w / n;
  // scalloped top + bottom (receipt) edges
  let top = `M${x} ${y + r}`;
  for (let i = 0; i < n; i++) top += ` a${step / 2} ${step / 2} 0 0 0 ${step} 0`;
  let bottom = "";
  for (let i = 0; i < n; i++) bottom += ` a${step / 2} ${step / 2} 0 0 0 ${-step} 0`;
  const path = `${top} L${x + w} ${y + h - r}${bottom} Z`;
  const fs = w * 0.36;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" rx="${rounded ? s * 0.22 : 0}" fill="${BG}"/>
  <path d="${path}" fill="${CARD}"/>
  <text x="${s / 2}" y="${y + h * 0.48}" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${fs}" fill="${INK}" text-anchor="middle" dominant-baseline="middle">₹€</text>
  <line x1="${x + w * 0.14}" x2="${x + w * 0.86}" y1="${y + h * 0.7}" y2="${y + h * 0.7}" stroke="${INK}" stroke-width="${s * 0.012}" stroke-dasharray="${s * 0.025} ${s * 0.018}"/>
  <rect x="${x + w * 0.2}" y="${y + h * 0.78}" width="${w * 0.6}" height="${s * 0.018}" rx="${s * 0.009}" fill="${INK}" opacity=".35"/>
</svg>`;
}
mkdirSync("public/icons", { recursive: true });
const jobs = [
  ["public/icons/icon-192.png", 192, 0.08, true],
  ["public/icons/icon-512.png", 512, 0.08, true],
  ["public/icons/maskable-192.png", 192, 0.18, false],
  ["public/icons/maskable-512.png", 512, 0.18, false],
  ["public/apple-touch-icon.png", 180, 0.12, false],
];
for (const [file, size, pad, rounded] of jobs) {
  await sharp(Buffer.from(svg(size, pad, rounded))).png().toFile(file);
  console.log("wrote", file);
}

// Opaque apple-touch-icon (iOS shows black for any transparency)
await sharp("public/apple-touch-icon.png").flatten({ background: BG }).removeAlpha().toFile("public/apple-touch-icon.tmp.png");
const { renameSync } = await import("node:fs");
renameSync("public/apple-touch-icon.tmp.png", "public/apple-touch-icon.png");

// iOS splash screens (portrait, CSS w x h @ dpr) on dark + light backgrounds
export const SPLASH = [
  [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2], [440, 956, 3], [402, 874, 3],
];
mkdirSync("public/splash", { recursive: true });
const mark = await sharp(Buffer.from(svg(512, 0.08, true))).png().toBuffer();
for (const [w, h, d] of SPLASH) {
  for (const [name, bg] of [["dark", BG], ["light", "#fbfaf8"]]) {
    const W = w * d, H = h * d, m = Math.round(W * 0.32);
    const icon = await sharp(mark).resize(m, m).toBuffer();
    await sharp({ create: { width: W, height: H, channels: 3, background: bg } })
      .composite([{ input: icon, left: Math.round((W - m) / 2), top: Math.round((H - m) / 2) }])
      .png({ compressionLevel: 9 }).toFile(`public/splash/${name}-${W}x${H}.png`);
  }
}
console.log("wrote splash");
