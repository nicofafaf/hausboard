import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const out = { stages: {}, pad: null };
const ids = ["schleusenwaerter","glockentakt","basstakt","blitzduell","blindstopp"];
const tvCtx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage();
for (const id of ids) {
  await tv.goto(`${B}/dev/familieparty?neu=1&a=minigame&spiel=${id}&only=tv&spieler=4`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(10600);
  await tv.screenshot({ path: `screenshots/runde-bc/tv-${id}-aufgabe.png` });
  out.stages[id] = await tv.evaluate(() => {
    const nodes = [...document.querySelectorAll("[data-view] *")].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
    let min = 999;
    for (const n of nodes) { const v = parseFloat(getComputedStyle(n).fontSize); if (v && v < min) min = v; }
    const panel = document.querySelector(".fp-game")?.getBoundingClientRect();
    const stage = document.querySelector('[class*="stage_"]')?.getBoundingClientRect();
    let cut = 0;
    for (const n of document.querySelectorAll('[class*="stage_"] *')) {
      const r = n.getBoundingClientRect();
      if (r.height > 0 && panel) cut = Math.max(cut, Math.round(r.bottom - panel.bottom));
    }
    return { min, stageH: stage && Math.round(stage.height), panelH: panel && Math.round(panel.height), cutBelowPanel: cut, title: document.querySelector(".fp-game h2")?.textContent ?? null };
  });
  console.log("tv", id, JSON.stringify(out.stages[id]));
}
// 1a: "Weiter" am Feld, 390 x 844
const padCtx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const pad = await padCtx.newPage();
await pad.goto(`${B}/dev/familieparty?only=pad&a=field&spieler=3`, { waitUntil: "domcontentloaded" });
await pad.waitForTimeout(2500);
const info = await pad.evaluate(() => {
  const next = document.querySelector("[class*=fp-pad__next] button");
  const bar = [...document.querySelectorAll("[class*=chrome]")].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0 && r.bottom > 700);
  const nr = next?.getBoundingClientRect();
  const bt = bar.length ? Math.min(...bar.map((r) => Math.round(r.top))) : null;
  return {
    next: nr && { top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height) },
    chromeTop: bt,
    gap: nr && bt !== null ? bt - Math.round(nr.bottom) : null,
    viewportH: innerHeight,
  };
});
out.pad = info;
await pad.screenshot({ path: "screenshots/runde-bc/handy-weiter-feld.png" });
console.log("pad", JSON.stringify(info));
fs.writeFileSync("/tmp/bc-final.json", JSON.stringify(out, null, 2));
await b.close();
