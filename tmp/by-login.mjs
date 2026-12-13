import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await c.newPage();
await p.goto(B + "/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1200);
for (const d of ["1", "2", "3", "4", "5", "6"]) {
  await p.getByRole("button", { name: d, exact: true }).first().click({ timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(120);
}
console.log("BUTTONS", JSON.stringify(await p.locator("button:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().slice(0, 24)))));
await p.getByRole("button", { name: /Anmelden|Weiter|Bestätigen/i }).first().click({ timeout: 3000 }).catch((e) => console.log("KLICK", String(e).slice(0, 60)));
await p.waitForTimeout(2500);
console.log("URL", p.url());
console.log("TEXT", (await p.locator("body").innerText()).slice(0, 200).replace(/\n+/g, " | "));
await b.close();
