// Runde BC: die fünf Bühnen am TV abbilden und messen.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3009";
const b = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
fs.mkdirSync("screenshots/runde-bc", { recursive: true });
const ids = ["schleusenwaerter", "glockentakt", "basstakt", "blitzduell", "blindstopp"];
const out = {};
for (const id of ids) {
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));
  p.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|navigator.vibrate/.test(m.text())) errs.push(m.text().slice(0, 160));
  });
  await p.goto(`${B}/dev/familieparty?neu=1&a=minigame&spiel=${id}&only=tv&spieler=4`, { waitUntil: "networkidle" });
  await p.waitForTimeout(10500);
  await p.screenshot({ path: `screenshots/runde-bc/tv-${id}-aufgabe.png` });
  const info = await p.evaluate(() => {
    const root = document.querySelector('[class*="stage"]');
    const nodes = [...document.querySelectorAll("[data-view] *")].filter((n) => {
      const t = (n.textContent ?? "").trim();
      return t.length > 0 && n.children.length === 0;
    });
    let min = 999;
    const small = [];
    for (const n of nodes) {
      const fs = parseFloat(getComputedStyle(n).fontSize);
      if (!fs) continue;
      if (fs < min) min = fs;
      if (fs < 28) small.push(`${n.className || n.tagName}:${fs}:${(n.textContent ?? "").slice(0, 20)}`);
    }
    const doc = document.documentElement;
    return {
      min,
      small: small.slice(0, 6),
      stageH: root ? Math.round(root.getBoundingClientRect().height) : null,
      scrollW: doc.scrollWidth,
      scrollH: doc.scrollHeight,
      body: document.body.className,
    };
  });
  out[id] = { ...info, errs: errs.slice(0, 3) };
  console.log(id, JSON.stringify(out[id]));
  await ctx.close();
}
fs.writeFileSync("/tmp/bc-stages.json", JSON.stringify(out, null, 2));
await b.close();
