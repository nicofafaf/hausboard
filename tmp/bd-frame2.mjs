import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3010";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const [game, vp] of [["halteband", { width: 390, height: 844 }], ["spurfolge", { width: 390, height: 844 }], ["signalwechsel", { width: 390, height: 844 }]]) {
  const help = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const hp = await help.newPage();
  await hp.goto(`${B}/dev/familieparty?neu=1&a=minigame&spiel=${game}&only=tv&spieler=3`, { waitUntil: "domcontentloaded" });
  await hp.waitForTimeout(3500);
  const text = await hp.evaluate(() => document.body.innerText);
  const code = (text.match(/Raum\s+(\d{5,6})/) || [])[1];
  console.log("code", code, vp.width);
  await hp.waitForTimeout(12000);
  const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(4000);
  const m = await p.evaluate(() => {
    const frame = document.querySelector('[class*="rahmen"]');
    if (!frame) return { missing: true, html: document.body.innerText.slice(0, 200) };
    const fr = frame.getBoundingClientRect();
    const nodes = [...frame.querySelectorAll("*")].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
    let minFont = 999;
    for (const n of nodes) { const v = parseFloat(getComputedStyle(n).fontSize); if (v && v < minFont) minFont = v; }
    const btns = [...frame.querySelectorAll("button")].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0);
    const minBtn = btns.length ? Math.min(...btns.map((r) => Math.round(r.height))) : null;
    const low = Math.max(...[...frame.querySelectorAll("*")].map((n) => n.getBoundingClientRect().bottom));
    return {
      frameH: Math.round(fr.height),
      frameScrolls: frame.scrollHeight > frame.clientHeight + 1,
      pageScroll: [document.documentElement.scrollHeight, innerHeight],
      minFont,
      minBtn,
      lowest: Math.round(low),
      status: document.querySelector('[class*="status"]')?.textContent?.slice(0, 40),
      buttons: [...frame.querySelectorAll("button")].map((n) => (n.textContent ?? "").trim()).slice(0, 5),
    };
  });
  m.errs = errs;
  console.log(game, JSON.stringify(m));
  await p.screenshot({ path: `screenshots/runde-bd/frame-${game}.png` });
  await ctx.close();
}
await b.close();
