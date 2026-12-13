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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR " + e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE " + m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:3008/haus", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".hausrow__main", { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2500));
console.log("ROWS " + JSON.stringify(await page.evaluate(() => ({
  rows: document.querySelectorAll(".hausrow").length,
  main: document.querySelectorAll(".hausrow__main").length,
  first: document.querySelector(".hausrow__main")?.outerHTML.slice(0, 200),
  titles: Array.from(document.querySelectorAll(".hausrow__title")).slice(0, 6).map((el) => el.textContent?.trim()),
}))));
const b = await page.locator(".hausrow__main").first().boundingBox();
if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
await new Promise((r) => setTimeout(r, 2500));
console.log("NACH_KLICK " + JSON.stringify(await page.evaluate(() => ({
  sheet: Boolean(document.querySelector(".tasksheet__panel")),
  dialogs: document.querySelectorAll('[role="dialog"]').length,
  classes: Array.from(document.querySelectorAll("[class*=task]")).map((el) => el.className).slice(0, 6),
  buttons: Array.from(document.querySelectorAll("button")).map((el) => el.textContent?.trim()).filter(Boolean).slice(0, 12),
}))));
await prisma.session.delete({ where: { id: s.id } });
await prisma.$disconnect();
await browser.close();
