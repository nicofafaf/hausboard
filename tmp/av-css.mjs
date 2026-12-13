import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/meine", { waitUntil: "networkidle" });
console.log(await p.evaluate(() => {
  const out = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list, media) => { for (const r of list) { if (r.cssRules && r.conditionText) walk(r.cssRules, r.conditionText); else if (r.selectorText?.includes("task__area")) out.push({ href: (sheet.href||"inline").split("/").pop(), media, rule: r.cssText.slice(0, 90) }); } };
    walk(rules, "");
  }
  return JSON.stringify(out.slice(-4), null, 0) + " | computed=" + getComputedStyle(document.querySelector(".task__area")).fontSize;
}));
await b.close();
