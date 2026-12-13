import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
export async function login(dir, pin) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
  const p = ctx.pages()[0] ?? (await ctx.newPage());
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1200);
  const tippe = async (t) => p.evaluate((txt) => { const b = [...document.querySelectorAll("button")].find((x) => (x.textContent ?? "").trim() === txt); b?.click(); }, t);
  for (const d of pin) { await tippe(d); await p.waitForTimeout(250); }
  const wert = await p.evaluate(() => document.querySelector('input[name="code"]')?.value);
  if (wert !== pin) console.log("PIN-FEHLER", wert);
  await tippe("OK");
  await p.waitForTimeout(3500);
  console.log(dir, "→", p.url(), (await p.locator("body").innerText()).slice(0, 60).replace(/\n+/g, " | "));
  return { ctx, p };
}
const a = await login("/tmp/bz-ada", "12345");
await a.p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await a.p.waitForTimeout(1800);
console.log("TEXT", (await a.p.locator("body").innerText()).slice(0, 400).replace(/\n+/g, " | "));
console.log("BTN", JSON.stringify(await a.p.locator("button:visible, a:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().slice(0, 22)).filter(Boolean).slice(0, 20))));
await a.p.screenshot({ path: "screenshots/runde-bz/00-familieparty.png" });
await a.ctx.close();
