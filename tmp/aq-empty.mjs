import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 900_000) } });
const ids = (await p.task.findMany({ where: { archivedAt: null, deletedAt: null }, select: { id: true } })).map((t) => t.id);
await p.task.updateMany({ where: { id: { in: ids } }, data: { archivedAt: new Date() } });
await p.$disconnect();
mkdirSync("screenshots/runde-aq", { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
const page = await context.newPage();
await page.goto("http://127.0.0.1:3008/", { waitUntil: "domcontentloaded" });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh", { timeout: 20000 });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => ({
  sentence: document.querySelector(".tvh__sentence")?.textContent,
  people: document.querySelectorAll(".tvh__person").length,
  names: document.querySelectorAll(".tvh__name").length,
  listRows: document.querySelectorAll(".tvh__task").length,
  empty: document.querySelector(".tvh__empty")?.textContent ?? null,
  scroll: [document.scrollingElement.scrollHeight, innerHeight],
  button: !!document.querySelector(".tvh__review"),
  text: document.body.innerText.replace(/\n+/g, " | ").slice(0, 300),
}));
console.log("LEER", JSON.stringify(info));
await page.screenshot({ path: "screenshots/runde-aq/1280x720-leer.png" });
await page.click(".tvh__review");
await page.waitForTimeout(600);
await page.screenshot({ path: "screenshots/runde-aq/1280x720-leer-rueckblick.png" });
await browser.close();
const p2 = new PrismaClient();
await p2.task.updateMany({ where: { id: { in: ids } }, data: { archivedAt: null } });
const back = await p2.task.count({ where: { archivedAt: null, deletedAt: null } });
await p2.$disconnect();
console.log("ZURUECK", ids.length, "archiviert,", back, "wieder offen");
