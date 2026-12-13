import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const id of ["spurfolge","halteband","saatkorb"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(`${B}/dev/familieparty?neu=1&a=minigame&spiel=${id}&only=pad`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(11000);
  const m = await p.evaluate(() => {
    const frame = document.querySelector('[data-phase]');
    const fr = frame?.getBoundingClientRect();
    const btns = [...document.querySelectorAll('[data-phase] button')].filter((n) => n.getBoundingClientRect().height > 0);
    return {
      frame: fr && { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height) },
      minBtn: btns.length ? Math.round(Math.min(...btns.map((n) => n.getBoundingClientRect().height))) : null,
      lowest: btns.length ? Math.round(Math.max(...btns.map((n) => n.getBoundingClientRect().bottom))) : null,
      title: frame?.querySelector("h2")?.textContent ?? null,
      scroll: document.documentElement.scrollHeight > innerHeight + 2,
    };
  });
  console.log(id, JSON.stringify(m));
  await p.screenshot({ path: `screenshots/runde-bd/handy-${id}-aufgabe.png` });
  await ctx.close();
}
await b.close();
