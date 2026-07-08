import { Resvg } from "@resvg/resvg-js";
import fs from "fs";

// Clean icon using STROKE-based sinusoidal wave lines
// This matches the look of the Material Symbols "waves" icon on the login page
// Using proper bezier approximation of sine waves

// Icon size
const SIZE = 512;
const RADIUS = 115; // Rounded corners (like app icons)

// Wave parameters
// Waves span from x=76 to x=436 (360px), amplitude=35, stroke=26
// 3 waves centered vertically: y=185, 256, 327
// Bezier sine approximation: k=50 (0.5518 * halfPeriod/2)
const WAVES = [
  { cy: 175, opacity: 0.75 },
  { cy: 256, opacity: 1.0 },
  { cy: 337, opacity: 0.75 },
];

const A = 38; // amplitude
const k = 50; // bezier control point offset for sine approximation
const x0 = 72,
  x1 = 256,
  x2 = 440;

function wavePath(cy) {
  return `M ${x0},${cy} C ${x0 + k},${cy - A} ${x1 - k},${cy - A} ${x1},${cy} C ${x1 + k},${cy + A} ${x2 - k},${cy + A} ${x2},${cy}`;
}

const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#135bec"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
  </defs>

  <!-- Rounded square background -->
  <rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="url(#bg)"/>

  <!-- 3 sinusoidal wave strokes - matches the login page icon style -->
  ${WAVES.map(
    (w) => `<path
    d="${wavePath(w.cy)}"
    stroke="white"
    stroke-width="27"
    stroke-linecap="round"
    stroke-linejoin="round"
    fill="none"
    opacity="${w.opacity}"
  />`,
  ).join("\n  ")}
</svg>`;

async function generateIcons() {
  try {
    // Save the SVG source
    fs.writeFileSync("public/flow-logo-static.svg", svgContent);
    console.log("✅ Saved flow-logo-static.svg");

    // Render PNGs
    const resvg192 = new Resvg(svgContent, {
      fitTo: { mode: "width", value: 192 },
    });
    fs.writeFileSync("public/pwa-192x192.png", resvg192.render().asPng());
    console.log("✅ Generated pwa-192x192.png");

    const resvg512 = new Resvg(svgContent, {
      fitTo: { mode: "width", value: 512 },
    });
    const png512 = resvg512.render().asPng();
    fs.writeFileSync("public/pwa-512x512.png", png512);
    fs.writeFileSync("public/maskable-icon-512x512.png", png512);
    console.log("✅ Generated pwa-512x512.png & maskable-icon-512x512.png");

    console.log("\n🎉 All icons generated with clean sine wave design!");
  } catch (err) {
    console.error("Error:", err);
  }
}

generateIcons();
