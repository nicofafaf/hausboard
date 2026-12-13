import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const host = await b.newContext({ viewport: { width: 1000, height: 900 } });
const hp = await host.newPage();
await hp.goto(`${B}/dev/familieparty?neu=1&a=start&spieler=2&lobby=1`, { waitUntil: "domcontentloaded" });
await hp.waitForTimeout(1500);
const code = hp.url().match(/code=(\d+)/)?.[1];
console.log("code", code);
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: "tmp/ba-a.json" });
const p = await ctx.newPage();
await p.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(2500);
for (let i = 0; i < 4; i += 1) {
  const roll = p.locator(".fp-pad__roll-button").first();
  if (await roll.count()) await roll.evaluate((e) => e.click()).catch(() => {});
  await p.waitForTimeout(2600);
  const has = await p.locator("[class*=fp-pad__next] button").count();
  if (has) break;
}
const info = await p.evaluate(() => {
  const next = document.querySelector("[class*=fp-pad__next] button");
  const menu = [...document.querySelectorAll("button,a")].find((n) => /Menü/.test(n.textContent || "") && n.getBoundingClientRect().height > 0);
  const nr = next?.getBoundingClientRect();
  const mr = menu?.getBoundingClientRect();
  const nextBox = document.querySelector("[class*=fp-pad__next]")?.getBoundingClientRect();
  return {
    next: nr && { top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height) },
    nextWrap: nextBox && { top: Math.round(nextBox.top), bottom: Math.round(nextBox.bottom) },
    menuTop: mr && Math.round(mr.top),
    gap: nr && mr ? Math.round(mr.top - nr.bottom) : null,
    vh: innerHeight,
  };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: "screenshots/runde-bc/handy-weiter-feld.png" });
await b.close();
