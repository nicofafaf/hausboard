import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const T = { ada: process.env.ADA, bo: process.env.BO };
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const mkPad = async (who) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c.addCookies([{ name: "hausboard_session", value: T[who], domain: "127.0.0.1", path: "/" }]);
  return await c.newPage();
};
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const pa = await mkPad("ada");
const pb = await mkPad("bo");
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=20`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await pa.waitForTimeout(1500);
const st = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const probe = async (label) => {
  const s = await st();
  const pads = [];
  for (const [n, p] of [["ada", pa], ["bo", pb]]) {
    pads.push({
      n,
      range: await p.locator('input[type="range"]').count(),
      rangeVal: await p.locator('input[type="range"]').first().inputValue().catch(() => null),
      number: await p.locator('input[type="number"]').count(),
      taps: await p.locator("button:visible").evaluateAll((ns) => ns.map((x) => ({ t: (x.textContent ?? "").trim().slice(0, 24), d: x.disabled, h: Math.round(x.getBoundingClientRect().height) })).filter((x) => /Schätz|Wette|Tippen|Bestät|Weiter|Würfeln/i.test(x.t))),
    });
  }
  console.log(label, JSON.stringify({ phase: s.phase, round: s.round, mini: s.minigame ? { game: s.minigame.gameId, status: s.minigame.status, roundPhase: s.minigame.phase } : null, pads }));
};
// vier Züge, dabei jedes Minispiel-Fenster beobachten
for (let i = 0; i < 4; i += 1) {
  for (const pad of [pa, pb]) {
    const roll = pad.locator(".fp-pad__roll-button");
    if (await roll.count()) { await roll.first().click().catch(() => {}); break; }
  }
  for (let k = 0; k < 8; k += 1) {
    await pa.waitForTimeout(700);
    const s = await st();
    if (s.minigame) { await probe(`mini-${i}-${k}`); }
    for (const pad of [pa, pb]) {
      const j = pad.locator(".fp-junction__target");
      if (await j.count()) { await j.first().click().catch(() => {}); break; }
      const t = pad.locator(".btn:visible").first();
      const lab = ((await t.textContent().catch(() => "")) ?? "").trim();
      if (/Wette setzen|Tippen|Bestätigen|Strecke/i.test(lab) && !(await t.isDisabled().catch(() => true))) {
        await t.click().catch(() => {});
        break;
      }
    }
  }
}
await tv.screenshot({ path: "screenshots/runde-bj/mini-tv.png" });
await pa.screenshot({ path: "screenshots/runde-bj/mini-handy.png" });
await b.close();
