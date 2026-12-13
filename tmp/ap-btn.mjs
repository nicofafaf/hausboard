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
await p.$disconnect();
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3008/", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
  await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh__task", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const b = document.querySelector(".tvh__review")?.getBoundingClientRect();
    const ol = document.querySelector(".tvh__tasks")?.getBoundingClientRect();
    return { btn: b && [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], ol: ol && [Math.round(ol.left), Math.round(ol.top), Math.round(ol.right), Math.round(ol.bottom)], vh: innerHeight };
  });
  console.log(w + "x" + h, JSON.stringify(info));
  await context.close();
}
await browser.close();
