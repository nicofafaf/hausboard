import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env });
const c = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await c.newPage();
const login = async (code) => {
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(1000);
  for (const d of code) { await p.getByRole("button", { name: d, exact: true }).first().click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(100); }
  await p.getByRole("button", { name: "OK", exact: true }).click({ timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(2500);
  return (await p.locator("body").innerText()).slice(0, 80).replace(/\n+/g, " | ");
};
console.log("LOGIN", await login("123456"), "URL", p.url());
await p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1500);
console.log("MENU", (await p.locator("body").innerText()).slice(0, 220).replace(/\n+/g, " | "));
console.log("KNÖPFE", JSON.stringify(await p.locator("button:visible, a.btn:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().slice(0, 26)).filter(Boolean).slice(0, 14))));
await p.screenshot({ path: "screenshots/runde-by/00-handy-familieparty.png" });
await b.close();
