import { chromium } from "playwright-core";
export const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
export async function login(dir, pin) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
  const p = ctx.pages()[0] ?? (await ctx.newPage());
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1000);
  const tippe = async (t) => p.evaluate((txt) => { const b = [...document.querySelectorAll("button")].find((x) => (x.textContent ?? "").trim() === txt); b?.click(); }, t);
  const wert = await p.evaluate(() => document.querySelector('input[name="code"]')?.value);
  if (wert) { for (const d of pin) { await tippe(d); await p.waitForTimeout(200); } await tippe("OK"); await p.waitForTimeout(3000); }
  return { ctx, p };
}
