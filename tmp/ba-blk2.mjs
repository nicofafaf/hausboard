import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008"; const code = "053235";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/ba-a.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await p.waitForTimeout(2200);
console.log(await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === "Weiter" && e.getBoundingClientRect().width > 0);
  const out = [];
  let el = btn;
  while (el && el !== document.documentElement) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    out.push({ c: (el.className || el.tagName).toString().slice(0, 30), h: Math.round(r.height), sh: el.scrollHeight, oy: s.overflowY, sp: el.scrollTop });
    el = el.parentElement;
  }
  const pad = document.querySelector('[class*="livePad"]');
  const before = btn ? Math.round(btn.getBoundingClientRect().y) : null;
  const scroller = [pad, ...document.querySelectorAll("*")].find((e) => e && e.scrollHeight > e.clientHeight + 4 && ["auto", "scroll"].includes(getComputedStyle(e).overflowY));
  if (pad) pad.scrollTop = 4000;
  if (scroller && scroller !== pad) scroller.scrollTop = 4000;
  return JSON.stringify({ out, before, padScroll: pad ? pad.scrollTop : null, padSh: pad ? pad.scrollHeight : null, padCh: pad ? pad.clientHeight : null, after: btn ? Math.round(btn.getBoundingClientRect().y) : null, scrollerClass: scroller ? (scroller.className || "").toString().slice(0, 30) : null });
}));
await p.screenshot({ path: "screenshots/runde-ba/probe-blk2.png" });
await b.close();
