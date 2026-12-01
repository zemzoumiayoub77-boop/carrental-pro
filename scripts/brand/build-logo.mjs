// =============================================================================
// Build the web logo variants from the official Hidaya Prestige Car artwork.
//
//   node scripts/brand/build-logo.mjs
//
// The supplied file has no transparency: the "transparent" checkerboard is
// painted into the pixels. The logo is gold (saturated) while the checkerboard
// is neutral grey, so each pixel's opacity is derived from its colour
// saturation and the grey is un-blended from anti-aliased edges. Geometry is
// untouched: no resizing, no reshaping — only background removal + trim.
//
// Outputs (public/brand/):
//   hidaya-logo-gold.png   official gold, transparent (light and dark backgrounds)
//   hidaya-logo-white.png  white, same alpha mask (dark backgrounds, photos)
//   hidaya-logo-ink.png    #101010, same alpha mask (light backgrounds, print)
//   hidaya-mark.png        car line-art only (square, for icons)
// =============================================================================
import sharp from "sharp";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");
const source = join(root, "assets", "brand", "hidaya-logo-original.webp");
const out = (name) => join(root, "public", "brand", name);

const BG = 233; // average of the two checkerboard greys (219 / 247)
const SAT_EDGE = 18; // below: background
const SAT_SOLID = 70; // above: fully opaque logo

const { data, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const gold = Buffer.alloc(width * height * 4);

for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  const a = Math.min(1, Math.max(0, (sat - SAT_EDGE) / (SAT_SOLID - SAT_EDGE)));
  if (a === 0) continue;
  // Un-blend the grey background from semi-transparent edge pixels
  const unblend = (c) => Math.round(Math.min(255, Math.max(0, (c - (1 - a) * BG) / a)));
  gold[j] = unblend(r);
  gold[j + 1] = unblend(g);
  gold[j + 2] = unblend(b);
  gold[j + 3] = Math.round(a * 255);
}

const recolor = (rgb) => {
  const buf = Buffer.from(gold);
  for (let j = 0; j < buf.length; j += 4) {
    if (buf[j + 3] === 0) continue;
    buf[j] = rgb[0];
    buf[j + 1] = rgb[1];
    buf[j + 2] = rgb[2];
  }
  return buf;
};

const raw = { raw: { width, height, channels: 4 } };
const save = (buf, name) =>
  sharp(buf, raw).trim({ threshold: 1 }).png({ compressionLevel: 9 }).toFile(out(name));

const results = await Promise.all([
  save(gold, "hidaya-logo-gold.png"),
  save(recolor([255, 255, 255]), "hidaya-logo-white.png"),
  save(recolor([16, 16, 16]), "hidaya-logo-ink.png"),
]);

// Car line-art only (rows above the wordmark), centred on a square for icons.
const carHeight = Math.round(height * 0.6);
const carArea = await sharp(gold, raw).extract({ left: 0, top: 0, width, height: carHeight }).png().toBuffer();
const car = await sharp(carArea).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
const side = Math.max(car.info.width, car.info.height) + 80;
await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: car.data, gravity: "centre" }])
  .png()
  .toFile(out("hidaya-mark.png"));

for (const [name, r] of [["gold", results[0]], ["white", results[1]], ["ink", results[2]]]) {
  console.log(`hidaya-logo-${name}.png ${r.width}x${r.height}`);
}
console.log(`hidaya-mark.png ${side}x${side}`);
