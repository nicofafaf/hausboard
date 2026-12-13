import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const mk = async (f, vp) => { const c = await b.newContext({ storageState: f, viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 }); const p = await c.newPage(); return p; };
const hostA = await mk("tmp/ba-a.json", { width: 390, height: 844 });
const guest = await mk("tmp/ba-b.json", { width: 390, height: 844 });
const hostB = await mk("tmp/ba-a.json", { width: 390, height: 844 });
const logs = [];
hostA.on("console", (m) => logs.push(`${m.type()}: ${m.text().slice(0, 80)}`));
await hostA.goto(`${B}/familieparty/spiel`, { waitUntil: "networkidle" });
await hostA.waitForTimeout(400);
await hostA.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await hostA.waitForTimeout(500);
await hostA.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await hostA.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await hostA.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await hostA.waitForTimeout(500);
await hostA.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await hostA.waitForTimeout(1200);
const code = (hostA.url().match(/code=(\d+)/) || [])[1];
await guest.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "networkidle" });
await guest.locator("input[name=code]").first().fill(code);
await guest.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await guest.waitForTimeout(2000);
// hostB startet die Partie; hostA schaut nur zu, ohne Neuladen.
await hostB.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await hostB.waitForTimeout(1200);
await hostB.getByRole("button", { name: /^Partie starten$/ }).first().evaluate((e) => e.click());
await hostB.waitForTimeout(2000);
for (const t of [1000, 3000, 6000, 10000]) {
  await hostA.waitForTimeout(t === 1000 ? 1000 : t - 1000);
  const txt = (await hostA.locator("body").innerText()).replace(/\s+/g, " ");
  console.log(t, "roll", await hostA.locator(".fp-pad__roll-button").count(), "live", await hostA.evaluate(() => document.querySelector("main")?.getAttribute("data-live")), "txt", txt.slice(0, 90));
}
console.log("LOGS", JSON.stringify(logs.slice(0, 8)));
console.log("CODE", code);
await b.close();
