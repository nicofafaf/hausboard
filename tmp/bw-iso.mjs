import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
b.on("disconnected", () => console.log("BROWSER WEG"));
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("crash", () => console.log("TV CRASH"));
tv.on("pageerror", (e) => console.log("ERR", String(e).slice(0, 120)));
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&dauer=15`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(8000);
console.log("TV lebt", b.isConnected(), (await tv.title()).slice(0, 40));
for (let i = 0; i < 6; i += 1) { await tv.waitForTimeout(2000); console.log("t", i, b.isConnected()); }
await b.close();
