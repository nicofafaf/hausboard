import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const prisma = new PrismaClient();
const mark = new Date();
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const token = randomBytes(32).toString("base64url");
const session = await prisma.session.create({
  data: {
    tokenHash: createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex"),
    personId: nico.id,
    role: nico.role,
    expiresAt: new Date(Date.now() + 3600_000),
  },
});

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addCookies([
  { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
]);
const phone = await context.newPage();
await phone.goto(BASE, { waitUntil: "domcontentloaded" });
await phone.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "haushalt" }),
  });
});

const must = () =>
  phone.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const body = await res.json();
    return { must: body.view.mustCount, clearedAt: body.view.clearedAt, stamp: body.stamp };
  });

console.log("VORHER", JSON.stringify(await must()));

const titles = [];
await phone.goto(BASE + "/abend", { waitUntil: "domcontentloaded" });
await phone.waitForSelector(".abendrow", { timeout: 20000 });
const rows = await phone.$$eval(".abendrow__title", (els) => els.map((el) => el.textContent?.trim() ?? ""));
titles.push(...rows.slice(0, 5));

let done = 0;
for (const title of titles) {
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".hausrow__main", { timeout: 20000 });
  const row = phone.locator(".hausrow", { hasText: title }).first();
  await row.locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 10000 });
  await sleep(250);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(1200);
  const state = await must();
  console.log("NACH", done, title.slice(0, 24), JSON.stringify(state));
  if (state.must === 0) break;
}

const stored = await prisma.setting.findUnique({ where: { key: "tv.closeAt" } });
console.log("MARKE", stored?.value ?? "keine");

// TV startet erst jetzt – ohne gestellte Daten.
const tv = await context.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".tvh", { timeout: 20000 });
const shown = await tv.waitForSelector(".tvh__moment--rest, .tvh__moment--all", { timeout: 10000 }).then(() => true).catch(() => false);
console.log("TV_NACHGEHOLT", shown);
if (shown) {
  console.log("TV_TEXT", await tv.evaluate(() => document.querySelector(".tvh__moment")?.innerText.replace(/\s+/g, " ").trim()));
  await sleep(400);
  await tv.screenshot({ path: "screenshots/runde-ai/1920x1080-nachgeholt.png" });
}

// Aufräumen: Erledigungen und Marke aus diesem Lauf.
const removed = await prisma.taskCompletion.deleteMany({ where: { createdAt: { gte: mark } } });
await prisma.setting.deleteMany({ where: { key: "tv.closeAt" } });
console.log("AUFGERAEUMT", removed.count);
await phone.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "heute" }),
  });
});
await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
