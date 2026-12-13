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
const tasks = await prisma.task.findMany({ where: { archivedAt: null, deletedAt: null }, select: { title: true, rhythm: true } });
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

const state = () =>
  phone.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const body = await res.json();
    return { must: body.view.mustCount, open: body.view.openCount, sentence: body.view.sentence };
  });

const start = await state();
console.log("VORHER", JSON.stringify(start));

let done = 0;
let lastMust = start.must;
let aborted = false;
for (let round = 0; round < 45; round += 1) {
  const now = await state();
  if (now.open === 0) break;
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".hausrow__main", { timeout: 20000 });
  const titles = await phone.$$eval(".hausrow__title", (els) => els.map((el) => el.textContent?.trim() ?? ""));
  // Erst alles, was nicht täglich ist, dann die täglichen Aufgaben.
  const pickDaily = now.must > 0 && !titles.some((title) => (rhythmOf.get(title) ?? "weekly") !== "daily");
  const title = titles.find((entry) => ((rhythmOf.get(entry) ?? "weekly") === "daily") === pickDaily);
  if (!title) break;
  const row = phone.locator(".hausrow", { hasText: title }).first();
  await row.locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 10000 });
  await sleep(180);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(600);
  const after = await state();
  if (after.must < lastMust && after.open > 0) {
    console.log("MUST_ZU_FRUEH", JSON.stringify(after), title);
    aborted = true;
  }
  lastMust = after.must;
}
const end = await state();
console.log("ERLEDIGT", done, JSON.stringify(end), aborted ? "ABBRUCH" : "");

// TV erst jetzt ansehen, ohne gestellte Daten.
const tv = await context.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".tvh", { timeout: 20000 });
const all = await tv.waitForSelector(".tvh__moment--all", { timeout: 12000 }).then(() => true).catch(() => false);
console.log("HEUTE_GESCHAFFT", all);
if (all) {
  await sleep(600);
  console.log("TEXT", await tv.evaluate(() => document.querySelector(".tvh__moment")?.innerText.replace(/\s+/g, " ").trim()));
  await tv.screenshot({ path: "screenshots/runde-aj/1920x1080-heute-geschafft-echt.png" });
}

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
