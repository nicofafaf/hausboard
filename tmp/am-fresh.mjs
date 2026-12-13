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
const tasks = await prisma.task.findMany({
  where: { archivedAt: null, deletedAt: null },
  select: { title: true, rhythm: true },
});
const rhythmOf = new Map(tasks.map((task) => [task.title, task.rhythm]));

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
const cookie = { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" };

const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await tvContext.addCookies([cookie]);
const tv = await tvContext.newPage();
await tv.goto(BASE, { waitUntil: "domcontentloaded" });
await tv.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "haushalt" }),
  });
});
await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".tvh", { timeout: 20000 });
await sleep(2500);

const sentence = () => tv.evaluate(() => document.querySelector(".tvh__sentence")?.textContent?.trim() ?? "");
const before = await sentence();
console.log("VORHER", JSON.stringify(before));

const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
await phoneContext.addCookies([cookie]);
const phone = await phoneContext.newPage();
await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
await phone.waitForSelector(".hausrow__main", { timeout: 20000 });

const timings = [];
for (let round = 0; round < 3; round += 1) {
  const current = await sentence();
  const titles = await phone.$$eval(".hausrow__title", (els) => els.map((el) => el.textContent?.trim() ?? ""));
  const daily = (title) => (rhythmOf.get(title) ?? "weekly") === "daily";
  const title = titles.find((entry) => !daily(entry)) ?? titles[0];
  const start = Date.now();
  await phone.locator(".hausrow", { hasText: title }).first().locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 10000 });
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  const clickedAt = Date.now();
  let changedAt = null;
  for (let i = 0; i < 100; i += 1) {
    const now = await sentence();
    if (now !== current) {
      changedAt = Date.now();
      break;
    }
    await sleep(50);
  }
  timings.push({ task: title, msAfterClick: changedAt ? changedAt - clickedAt : null, msAfterStart: changedAt ? changedAt - start : null });
  await sleep(1500);
}

console.log("LATENZ", JSON.stringify(timings));

const removed = await prisma.taskCompletion.deleteMany({ where: { createdAt: { gte: mark } } });
await prisma.setting.deleteMany({ where: { key: "tv.closeAt" } });
console.log("ZURUECK", removed.count);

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
