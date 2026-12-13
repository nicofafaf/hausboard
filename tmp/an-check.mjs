import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 900_000) } });
const add = async (id, name, order) => { await p.person.deleteMany({ where: { id } }); await p.person.create({ data: { id, name, role: "GUEST", rotationOrder: order, active: true } }); };
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
async function names(width, height, seconds) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3008/", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
  await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh__name", { timeout: 20000 });
  const seq = [];
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    seq.push(await page.evaluate(() => [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()).join(",")));
    await page.waitForTimeout(1000);
  }
  const lowest = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".tvh__name")].map((n) => n.getBoundingClientRect().bottom)));
  await context.close();
  return { first: seq[0], uniq: [...new Set(seq.flatMap((s) => s.split(",")))], distinct: new Set(seq).size, lowest };
}
await add("an-kai", "Kai", null);
await add("an-kevin", "Kevin", null);
console.log("OHNE_ROTATION", JSON.stringify(await names(1280, 720, 12)));
await p.person.deleteMany({ where: { id: { in: ["an-kai", "an-kevin"] } } });
await add("an-a", "Anna", 10);
await add("an-b", "Bruno", 11);
console.log("MIT_ROTATION", JSON.stringify(await names(1280, 720, 26)));
await p.person.deleteMany({ where: { id: { in: ["an-a", "an-b"] } } });
await browser.close();
await p.$disconnect();
