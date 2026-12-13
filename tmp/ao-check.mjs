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
const put = async (id, name, role, order) => { await p.person.deleteMany({ where: { id } }); await p.person.create({ data: { id, name, role, rotationOrder: order, active: true } }); };
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
async function seen(width, height, seconds) {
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
  await context.close();
  const flat = [...new Set(seq.flatMap((s) => s.split(",")))];
  return { windows: new Set(seq).size, names: flat, first: seq[0], maxRows: Math.max(...seq.map((s) => s.split(",").length)) };
}
// 1) Freunde mit rotationOrder wie live (3 und 4) -> keine Zeile
await put("ao-kai", "Kai", "FRIEND", 3);
await put("ao-kevin", "Kevin", "FRIEND", 4);
console.log("FRIEND_MIT_ROTATION", JSON.stringify(await seen(1280, 720, 12)));
// 2) zwei weitere ADMIN mit Aufgaben -> Rotation
await p.person.deleteMany({ where: { id: { in: ["ao-kai", "ao-kevin"] } } });
await put("ao-anna", "Anna", "ADMIN", 10);
await put("ao-bruno", "Bruno", "ADMIN", 11);
console.log("MEHR_ADMINS", JSON.stringify(await seen(1280, 720, 26)));
await p.person.deleteMany({ where: { id: { in: ["ao-anna", "ao-bruno"] } } });
await browser.close();
await p.$disconnect();
