import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
const env = {}; for (const line of readFileSync(".env","utf8").split("\n")) { const i=line.indexOf("="); if (i>0) env[line.slice(0,i).trim()] = line.slice(i+1).trim().replace(/^["']|["']$/g,""); }
const prisma = new PrismaClient();
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
const s = await prisma.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now()+3600e3) } });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3008", { waitUntil: "domcontentloaded" });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
const res = await page.evaluate(async () => (await (await fetch("/api/tv/haushalt", { cache: "no-store" })).json()));
console.log("STAGE", JSON.stringify(res.view.stage.map((c) => [c.personId, c.name, c.must, c.tasks.length])));
let stamp = 0;
await page.route("**/api/tv/haushalt", async (route) => {
  const r = await route.fetch();
  const body = await r.json();
  stamp += 1;
  await route.fulfill({ json: { stamp: `leer-${stamp}`, view: { ...body.view, stage: body.view.stage.map((c, i) => i === 2 ? { ...c, tasks: [] } : c) } } });
});
await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh__next, .tvh__nextnone", { timeout: 20000 });
await new Promise((r) => setTimeout(r, 1500));
console.log("LEER", JSON.stringify(await page.evaluate(() => ({
  none: Array.from(document.querySelectorAll(".tvh__nextnone")).map((el) => el.textContent?.trim()),
  font: document.querySelector(".tvh__nextnone") ? getComputedStyle(document.querySelector(".tvh__nextnone")).fontSize : null,
  rect: document.querySelector(".tvh__nextnone")?.getBoundingClientRect().width ?? null,
}))));
await page.screenshot({ path: "screenshots/runde-aj/1920x1080-nichts-fuer-dich.png" });
await page.unroute("**/api/tv/haushalt");
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "heute" }) }); });
await prisma.session.delete({ where: { id: s.id } });
await prisma.$disconnect();
await browser.close();
