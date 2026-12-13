import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008"; const code = "053235";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/ba-a.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await p.waitForTimeout(2200);
const info = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === "Weiter" && e.getBoundingClientRect().width > 0);
  const se = document.scrollingElement;
  const pad = document.querySelector('[class*="livePad"]');
  const box = btn ? btn.getBoundingClientRect() : null;
  const chain = [];
  let el = btn;
  while (el && chain.length < 8) { const s = getComputedStyle(el); chain.push({ c: (el.className || el.tagName).toString().slice(0, 26), oy: s.overflowY, h: Math.round(el.getBoundingClientRect().height), sh: el.scrollHeight }); el = el.parentElement; }
  return { btn: box ? { y: Math.round(box.y), h: Math.round(box.height) } : null, scrollH: se.scrollHeight, innerH: innerHeight, padH: pad ? Math.round(pad.getBoundingClientRect().height) : null, chain };
});
console.log(JSON.stringify(info, null, 1));
await p.evaluate(() => window.scrollTo(0, 9999));
await p.waitForTimeout(300);
const after = await p.evaluate(() => { const btn = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === "Weiter" && e.getBoundingClientRect().width > 0); return { y: btn ? Math.round(btn.getBoundingClientRect().y) : null, scrollY }; });
console.log("after scroll", JSON.stringify(after));
await p.screenshot({ path: "screenshots/runde-ba/probe-blocker-stage.png" });
await b.close();
