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
await ctx.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/" }]);
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:3008", { waitUntil: "domcontentloaded" });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh", { timeout: 20000 });
await new Promise((r) => setTimeout(r, 1500));
console.log(JSON.stringify(await page.evaluate(() => {
  const third = document.querySelectorAll(".tvh__task")[2];
  const title = third?.querySelector(".tvh__tasktitle");
  const meta = third?.querySelector(".tvh__taskmeta");
  const cs = title ? getComputedStyle(title) : null;
  const row = third ? getComputedStyle(third) : null;
  return {
    rowH: third?.getBoundingClientRect().height,
    titleH: title?.getBoundingClientRect().height,
    titleScroll: title?.scrollHeight,
    titleLine: cs?.lineHeight,
    titlePad: row?.paddingTop,
    metaH: meta?.getBoundingClientRect().height,
    metaFont: meta ? getComputedStyle(meta).fontSize : null,
    clamp: cs?.webkitLineClamp,
  };
})));
await page.screenshot({ path: 'screenshots/runde-ai/1920x1080-buehne-ai.png' });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "heute" }) }); });
await prisma.session.delete({ where: { id: s.id } });
await prisma.$disconnect();
await browser.close();
