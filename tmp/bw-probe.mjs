import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); return await c.newPage(); };
const p0 = await mk();
await p0.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=15`, { waitUntil: "domcontentloaded" });
await p0.waitForTimeout(1200);
const code = await p0.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await p0.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
const pa = await mk(); const pb = await mk();
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
const st = async () => { const r = await fetch(`${B}/api/spiele/${code}/state?view=tv`); return r.json(); };
for (let i = 0; i < 120; i += 1) {
  const s = await st();
  if (i % 10 === 0) console.log(i, "phase", s.phase, "mini", s.minigame?.status ?? "-", "round", s.round);
  if (s.phase === "ergebnis") { console.log("ENDE erreicht"); break; }
  let clicked = false;
  for (const p of [pa, pb]) {
    for (const sel of [".fp-pad__roll-button", ".gamepad__primary", ".fp-pad__bigtap", "form button.btn"]) {
      const n = await p.locator(sel).count();
      for (let k = 0; k < n; k += 1) {
        const t = p.locator(sel).nth(k);
        if (await t.isDisabled().catch(() => true)) continue;
        if (!(await t.isVisible().catch(() => false))) continue;
        await t.click({ timeout: 1500 }).catch(() => {});
        clicked = true; break;
      }
      if (clicked) break;
    }
    if (clicked) break;
  }
  await p0.waitForTimeout(clicked ? 700 : 1200);
}
await b.close();
