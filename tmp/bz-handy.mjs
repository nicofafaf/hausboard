import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const ctx = await chromium.launchPersistentContext("/tmp/bz-ada", { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
for (const pfad of ["/familieparty", "/spiele/beitreten"]) {
  await p.goto(B + pfad, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const kn = [...document.querySelectorAll("button, a, input")].filter((n) => { const b = n.getBoundingClientRect(); const s = getComputedStyle(n); return b.width > 0 && b.height > 0 && s.visibility !== "hidden"; });
    const klein = kn.map((n) => Math.round(Math.min(n.getBoundingClientRect().width, n.getBoundingClientRect().height))).sort((a, z) => a - z)[0] ?? null;
    const texte = [...document.querySelectorAll("body *")].filter((n) => (n.textContent ?? "").trim() && n.childElementCount === 0 && n.getBoundingClientRect().height > 0);
    const text = Math.min(...texte.map((n) => parseFloat(getComputedStyle(n).fontSize) || 99));
    const cut = [...document.querySelectorAll("body *")].filter((n) => n.scrollWidth > n.clientWidth + 2 && getComputedStyle(n).overflowX !== "visible").map((n) => (n.textContent ?? "").trim().slice(0, 30)).slice(0, 3);
    return { ziele: kn.length, klein, kleinText: text, scroll: document.documentElement.scrollHeight > innerHeight + 2, doc: document.documentElement.scrollHeight, cut };
  });
  console.log(pfad, JSON.stringify(r));
  await p.screenshot({ path: `screenshots/runde-bz/handy-${pfad.replace(/\W/g, "_")}.png` });
}
await ctx.close();
