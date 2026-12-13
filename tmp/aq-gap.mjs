import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) { const i = line.indexOf("="); if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
const p = new PrismaClient();
const nico = await p.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
await p.session.create({ data: { tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"), personId: nico.id, role: nico.role, expiresAt: new Date(Date.now() + 600_000) } });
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
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), rows: s.gridTemplateRows, gap: s.rowGap, align: s.alignContent, overflow: s.overflow }; };
  return { section: r(".tvh"), body: r(".tvh__body"), people: r(".tvh__people"), ol: r(".tvh__tasks"), lastPerson: Math.round([...document.querySelectorAll(".tvh__person")].at(-1).getBoundingClientRect().bottom), vh: innerHeight };
});
console.log(JSON.stringify(info));
await browser.close();
