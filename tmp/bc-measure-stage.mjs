import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
const p = await ctx.newPage();
for (const id of ["schleusenwaerter","glockentakt","basstakt","blitzduell","blindstopp"]) {
  await p.goto(`http://127.0.0.1:3008/dev/familieparty?neu=1&a=minigame&spiel=${id}&only=tv&spieler=4`, { waitUntil: "networkidle" });
  await p.waitForTimeout(10500);
  await p.screenshot({ path: `screenshots/runde-bc/tv-${id}-aufgabe.png` });
  const m = await p.evaluate(() => {
    const panel = document.querySelector(".fp-game");
    const stage = document.querySelector('[class*="stage_"]');
    const sr = stage?.getBoundingClientRect(), pr = panel?.getBoundingClientRect();
    let deepest = 0, widest = 0;
    if (stage && sr) for (const n of stage.querySelectorAll("*")) {
      const r = n.getBoundingClientRect();
      if (r.height === 0) continue;
      deepest = Math.max(deepest, r.bottom - sr.bottom);
      widest = Math.max(widest, r.right - sr.right);
    }
    return { stageH: sr && Math.round(sr.height), panelBottom: pr && Math.round(pr.bottom), stageBottom: sr && Math.round(sr.bottom), deepOverflow: Math.round(deepest), wideOverflow: Math.round(widest) };
  });
  console.log(id, JSON.stringify(m));
}
await b.close();
