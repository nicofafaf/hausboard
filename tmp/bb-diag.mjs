import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008"; const code = "224082";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/ba-a.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
const info = await p.evaluate(() => {
  const els = [...document.querySelectorAll(".fp-pad__roll-button")];
  return els.map((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return { t: e.textContent.trim().slice(0, 12), w: Math.round(r.width), h: Math.round(r.height), d: s.display, v: s.visibility, dis: e.disabled }; });
});
console.log("ROLLS", JSON.stringify(info));
const el = p.locator(".fp-pad__roll-button").first();
console.log("count", await el.count(), "visible", await el.isVisible().catch((e) => String(e).slice(0, 60)), "enabled", await el.isEnabled().catch(() => "?"));
await el.evaluate((n) => n.click()).catch((e) => console.log("clickerr", String(e).slice(0, 60)));
await p.waitForTimeout(2500);
const st = await (await fetch(`${B}/api/spiele/${code}/state`)).json();
console.log("AFTER", st.phase, st.familieparty?.turnId);
await b.close();
