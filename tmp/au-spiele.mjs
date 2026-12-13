import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
const drag = async (x1, x2, y) => { await p.mouse.move(x1, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(x1 + ((x2 - x1) * i) / 8, y); await p.mouse.up(); await p.waitForTimeout(900); };
await p.goto("http://127.0.0.1:3008/bereich/spiele", { waitUntil: "networkidle" });
await p.waitForTimeout(600);
const seq = [p.url()];
for (let i = 0; i < 3; i++) { await drag(330, 60, 60); seq.push(p.url()); }
const seq2 = [p.url()];
await p.goto("http://127.0.0.1:3008/bereich/spiele", { waitUntil: "networkidle" });
await p.waitForTimeout(500);
for (let i = 0; i < 3; i++) { await drag(60, 330, 60); seq2.push(p.url()); }
console.log(JSON.stringify({ left: seq.map((u) => u.replace("http://127.0.0.1:3008", "")), right: seq2.map((u) => u.replace("http://127.0.0.1:3008", "")) }));
await b.close();
