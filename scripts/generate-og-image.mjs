// Generates the static Open Graph image (1200x630) served at /og-image.png.
// Run from the repo root with: node scripts/generate-og-image.mjs
// Requires the Vazirmatn font installed on the system (fontconfig family
// "Vazirmatn") and the `sharp` package (already a dependency of Next.js).
import sharp from "sharp";

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fbfaf7"/>
      <stop offset="1" stop-color="#f2f0ec"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1080" cy="90" r="220" fill="#c83122" opacity="0.08"/>
  <circle cx="120" cy="600" r="180" fill="#c83122" opacity="0.06"/>
  <rect x="0" y="0" width="1200" height="14" fill="#c83122"/>
  <g font-family="Vazirmatn" text-anchor="end">
    <text x="1110" y="250" font-size="96" font-weight="700" fill="#1a1512">شمالی‌کارت</text>
    <text x="1110" y="335" font-size="40" font-weight="500" fill="#615953">پلتفرم آگهی و تبلیغ کسب‌وکار</text>
    <text x="1110" y="520" font-size="34" font-weight="500" fill="#c83122">shomalicard.ir</text>
  </g>
  <rect x="72" y="470" width="16" height="80" rx="8" fill="#c83122"/>
</svg>`;

await sharp(Buffer.from(svg))
  .png()
  .toFile("apps/web/public/og-image.png");

console.log("wrote apps/web/public/og-image.png");
