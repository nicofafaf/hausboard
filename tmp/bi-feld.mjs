import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const T = { ada: process.env.ADA, bo: process.env.BO };
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const tv = await b.newPage({ viewport: { width: 1600, height: 900 } });
const mkPad = async (who) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c.addCookies([{ name: "hausboard_session", value: T[who], domain: "127.0.0.1", path: "/" }]);
  return await c.newPage();
};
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
await pa.locator(".fp-pad__roll-button").first().click();
await pa.waitForTimeout(2500);
const s = await st();
console.log("phase", s.phase, "turnId", s.turnId, "field", s.currentField?.title ?? s.currentField?.kind, "minigame", s.minigame?.status);
for (const [n, p] of [["ada", pa], ["bo", pb]]) {
  const btns = await p.locator("button:visible").evaluateAll((ns) =>
    ns.map((x) => ({ t: (x.textContent ?? "").trim().slice(0, 40), c: String(x.className).slice(0, 50), d: x.disabled, y: Math.round(x.getBoundingClientRect().y) })),
  );
  console.log(n, JSON.stringify(btns.filter((x) => x.y < 900)));
}
await tv.screenshot({ path: "screenshots/runde-bi/feld-tv.png" });
await pa.screenshot({ path: "screenshots/runde-bi/feld-handy.png" });
await b.close();
