import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const size of [[1920,1080],[1280,720]]) {
  const p = await b.newPage({ viewport: { width: size[0], height: size[1] } });
  await p.goto(`${B}/dev/familieparty?neu=1&spieler=2&dauer=15`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, body: document.body.scrollHeight, over: getComputedStyle(document.documentElement).overflow }));
  console.log(size.join("x"), JSON.stringify(r));
  await p.close();
}
await b.close();
