import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const ctx = await chromium.launchPersistentContext("/tmp/bz-ada", { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
await p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1500);
const r = await p.evaluate(() => {
  const labels = [...document.querySelectorAll("label.fp-mode, label.fp-duration, label.fp-player, label.fp-players, .fp-mode, .fp-duration")];
  const gr = labels.map((n) => { const b = n.getBoundingClientRect(); return { t: (n.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 18), w: Math.round(b.width), h: Math.round(b.height) }; });
  const sichtbar = [...document.querySelectorAll("body *")].filter((n) => (n.textContent ?? "").trim() && n.childElementCount === 0 && n.getBoundingClientRect().height > 0 && !n.closest(".fp-sr"));
  const kleinText = Math.min(...sichtbar.map((n) => parseFloat(getComputedStyle(n).fontSize) || 99));
  const geschnitten = sichtbar.filter((n) => n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).overflowX !== "visible").map((n) => (n.textContent ?? "").trim().slice(0, 24));
  return { anzahl: gr.length, kleinste: gr.sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h)).slice(0, 3), kleinText, geschnitten: geschnitten.slice(0, 4), scroll: document.documentElement.scrollHeight > innerHeight + 2, doc: document.documentElement.scrollHeight };
});
console.log(JSON.stringify(r));
await ctx.close();
