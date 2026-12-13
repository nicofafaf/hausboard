import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
await p.person.updateMany({ where: { id: { in: ["selina", "lukas"] } }, data: { role: "ADMIN" } });
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 900_000) } });
await p.$disconnect();
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ viewport: { width: 900, height: 600 } });
await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
const page = await context.newPage();
await page.goto("http://127.0.0.1:3008/", { waitUntil: "domcontentloaded" });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh__task", { timeout: 20000 });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; };
  const people = [...document.querySelectorAll(".tvh__person")];
  return {
    vh: innerHeight,
    people: people.map((el) => ({
      box: b(el),
      who: b(el.querySelector(".tvh__who")),
      name: b(el.querySelector(".tvh__name")),
      points: b(el.querySelector(".tvh__points")),
      expect: b(el.querySelector(".tvh__expect")),
      next: b(el.querySelector(".tvh__next")),
      lines: [...el.querySelectorAll(".tvh__nexttask")].map((li) => ({ box: b(li), fs: getComputedStyle(li).fontSize, lh: getComputedStyle(li).lineHeight })),
    })),
    listTop: b(document.querySelector(".tvh__tasks")),
    sentence: b(document.querySelector(".tvh__sentence")),
    head: b(document.querySelector(".tvh__head")),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
