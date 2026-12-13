import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: "tmp/ba-a.json" });
const p = await ctx.newPage();
await p.goto(`${B}/familieparty/spiel`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(4000);
await p.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await p.waitForTimeout(600);
await p.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await p.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await p.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await p.waitForTimeout(600);
await p.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await p.waitForTimeout(2500);
// zweite Person beitreten lassen
const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: "tmp/ba-b.json" });
const p2 = await c2.newPage();
const code2 = (p.url().match(/code=(\d+)/) || [])[1];
await p2.goto(`${B}/bereich/spiele?code=${code2}`, { waitUntil: "domcontentloaded" });
await p2.waitForTimeout(2500);
await p2.locator("input[name=code]").first().fill(code2);
await p2.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await p2.waitForTimeout(2000);
const lobby = await p.getByRole("button", { name: /Partie starten|Spiel starten|Losgeht/ }).count();
if (lobby) await p.getByRole("button", { name: /Partie starten|Spiel starten|Losgeht/ }).first().evaluate((e) => e.click()).catch(() => {});
await p.waitForTimeout(2500);
for (let i = 0; i < 5; i += 1) {
  const roll = p.locator(".fp-pad__roll-button").first();
  if (await roll.count()) await roll.evaluate((e) => e.click()).catch(() => {});
  await p.waitForTimeout(2800);
  if (await p.locator("[class*=fp-pad__next] button").count()) break;
}
const info = await p.evaluate(() => {
  const next = document.querySelector("[class*=fp-pad__next] button");
  const menu = [...document.querySelectorAll("button,a")].find((n) => /Menü/.test(n.textContent || "") && n.getBoundingClientRect().height > 0);
  const nr = next?.getBoundingClientRect();
  const mr = menu?.getBoundingClientRect();
  return {
    next: nr && { top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height), w: Math.round(nr.width) },
    menuTop: mr && Math.round(mr.top),
    gap: nr && mr ? Math.round(mr.top - nr.bottom) : null,
    vh: innerHeight,
  };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: "screenshots/runde-bc/handy-weiter-feld.png" });
await b.close();
