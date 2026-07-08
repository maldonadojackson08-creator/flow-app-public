import { Resvg } from "@resvg/resvg-js";
import fs from "fs";

const svgPath = "public/flow-logo.svg";

async function run() {
  try {
    const svgStr = fs.readFileSync(svgPath, "utf8");
    // fallback stripping bom
    const finalSvg = svgStr.charCodeAt(0) === 0xfeff ? svgStr.slice(1) : svgStr;

    const resvg192 = new Resvg(finalSvg, {
      fitTo: { mode: "width", value: 192 },
    });
    const png192 = resvg192.render();
    fs.writeFileSync("public/pwa-192x192.png", png192.asPng());

    const resvg512 = new Resvg(finalSvg, {
      fitTo: { mode: "width", value: 512 },
    });
    const png512 = resvg512.render();
    fs.writeFileSync("public/pwa-512x512.png", png512.asPng());
    fs.writeFileSync("public/maskable-icon-512x512.png", png512.asPng());

    console.log("PNGs written successfully using resvg-js!");
  } catch (e) {
    console.error("Error rendering PNG:", e);
  }
}
run();
