import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008"; const code = process.argv[2] ?? "537892";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
let n = 0;
for (let i = 0; i < 5; i += 1) {
  const c = await b.newContext({ storageState: "tmp/ba-a.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  const msgs = [];
  p.on("console", (m) => { if (m.type() === "error" && /418/.test(m.text())) msgs.push(m.text()); });
  p.on("pageerror", (e) => { if (/418/.test(String(e))) msgs.push(String(e)); });
  await p.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
  await p.waitForTimeout(2000);
  n += msgs.length;
  if (i === 0 && msgs.length) console.log("MSG", msgs[0].slice(0, 200));
  await c.close();
}
console.log("418count", n, "of 5 loads");
await b.close();
