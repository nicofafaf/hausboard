import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3009";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
const p = await ctx.newPage();
const codes = [];
p.on("response", (r) => { if (r.url().includes("/dev/familieparty") && r.status() >= 400) console.log("HTTP", r.status(), r.url()); });
await p.goto(`${B}/dev/familieparty?neu=1&a=minigame&spiel=glockentakt&only=tv&spieler=4`, { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
const code = await p.evaluate(() => document.body.innerText.match(/\d{5,6}/g)?.slice(0,3));
const url = p.url();
const m = url.match(/code=(\d+)/);
const roomCode = m ? m[1] : (code || [])[0];
console.log("room", roomCode);
// jetzt ein zweites Spiel erzwingen, während das erste noch läuft
await p.goto(`${B}/dev/familieparty?code=${roomCode}&a=minigame&spiel=basstakt&only=tv`, { waitUntil: "networkidle" });
await p.waitForTimeout(12000);
console.log("title2", await p.locator(".fp-game h2").first().textContent().catch(() => "keins"));
// kleine Texte am TV außerhalb des Spiels
const small = await p.evaluate(() => {
  const nodes = [...document.querySelectorAll("[data-view] *")].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
  return nodes.map((n) => ({ t: (n.textContent ?? "").trim().slice(0, 26), fs: parseFloat(getComputedStyle(n).fontSize), c: String(n.className).slice(0, 60) })).filter((x) => x.fs && x.fs < 28).slice(0, 8);
});
console.log("small", JSON.stringify(small));
await b.close();
