import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const js of [true, false]) {
  const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, javaScriptEnabled: js });
  const p = await c.newPage();
  await p.goto("http://127.0.0.1:3008/essen", { waitUntil: "networkidle" });
  await p.waitForTimeout(700);
  const sl = [];
  for (const n of [2, 3]) {
    await p.click(`a[href="#essen-seite-${n}"]`);
    await p.waitForTimeout(800);
    sl.push(await p.evaluate(() => Math.round(document.querySelector(".esspager__track").scrollLeft)));
    await p.screenshot({ path: `screenshots/runde-az/_essen-seite${n}-390-${js ? "js" : "nojs"}.png` });
  }
  console.log(JSON.stringify({ js, scrollLeft: sl }));
  await c.close();
}
await b.close();
