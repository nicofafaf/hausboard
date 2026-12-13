import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const out = [];
for (const js of [true, false]) {
  const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, javaScriptEnabled: js });
  const p = await c.newPage();
  const errors = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(String(e)));
  for (const path of ["/essen", "/bereich/spiele"]) {
    await p.goto("http://127.0.0.1:3008" + path, { waitUntil: "networkidle" });
    await p.waitForTimeout(800);
    const data = await p.evaluate(() => {
      const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
      const texts = [...document.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ f: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 20), c: (el.className || "").toString().slice(0, 24) })).sort((a, b) => a.f - b.f);
      const cut = [...document.querySelectorAll("*")].filter(vis).filter((el) => { const s = getComputedStyle(el); if (s.overflowX === "auto" || s.overflowY === "auto" || s.overflowX === "scroll" || s.overflowY === "scroll") return false; if (el.closest(".visually-hidden")) return false; return el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2; }).map((el) => (el.className || el.tagName).toString().slice(0, 28));
      const taps = [...document.querySelectorAll("a[href],button,summary,input,select,textarea")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
      return { h: document.scrollingElement.scrollHeight, w: document.scrollingElement.scrollWidth, min: texts[0], cut: cut.slice(0, 5), cutN: cut.length, small: taps.length, smallList: taps.slice(0, 5) };
    });
    out.push({ js, path, ...data, errors: errors.length });
    console.log(JSON.stringify({ js, path, ...data, err: errors.length }));
    await p.screenshot({ path: `screenshots/runde-az/${path.replace(/\W+/g, "_")}-390-${js ? "js" : "nojs"}.png` });
    if (path === "/essen") {
      for (let i = 2; i <= 3; i++) {
        await p.click(`a[href="#essen-seite-${i}"]`).catch(() => {});
        await p.waitForTimeout(700);
        await p.screenshot({ path: `screenshots/runde-az/_essen-seite${i}-390-${js ? "js" : "nojs"}.png` });
      }
    }
  }
  await c.close();
}
await b.close();
