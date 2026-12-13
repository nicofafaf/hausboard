import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const MODE = process.argv[2] ?? "must";
const OUT = "screenshots/runde-al";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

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
    return { must: body.view.mustCount, open: body.view.openCount };
  });

console.log("VORHER", JSON.stringify(await state()));

let done = 0;
for (let round = 0; round < 40; round += 1) {
  const now = await state();
  if (MODE === "must" ? now.must === 0 : now.open === 0) break;
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".hausrow__main", { timeout: 20000 });
  const titles = await phone.$$eval(".hausrow__title", (els) => els.map((el) => el.textContent?.trim() ?? ""));
  const daily = (title) => (rhythmOf.get(title) ?? "weekly") === "daily";
  const pickDaily = MODE === "must" ? true : now.must > 0 && !titles.some((title) => !daily(title));
  const title = titles.find((entry) => daily(entry) === pickDaily);
  if (!title) break;
  await phone.locator(".hausrow", { hasText: title }).first().locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 10000 });
  await sleep(180);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(600);
}
console.log("ERLEDIGT", done, JSON.stringify(await state()));

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  const tvContext = await browser.newContext({ viewport: { width: w, height: h } });
  await tvContext.addCookies([
    { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
  const tv = await tvContext.newPage();
  await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  const shown = await tv
    .waitForSelector(".tvh__moment--all, .tvh__moment--rest", { timeout: 12000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) {
    console.log(key, "KEIN ABSCHLUSS");
    await tvContext.close();
    continue;
  }
  await sleep(700);
  const info = await tv.evaluate(() => {
    const doc = document.scrollingElement;
    const moment = document.querySelector(".tvh__moment");
    const title = document.querySelector(".tvh__momenttitle");
    const line = document.querySelector(".tvh__momentline");
    return {
      scroll: [doc.scrollHeight, innerHeight],
      noScroll: doc.scrollHeight === innerHeight,
      title: title?.textContent?.trim(),
      titleFont: title ? getComputedStyle(title).fontSize : null,
      line: line?.textContent?.trim(),
      lineFont: line ? getComputedStyle(line).fontSize : null,
      who: document.querySelector(".tvh__momentwho")?.textContent?.trim() ?? null,
      whoLine: document.querySelector(".tvh__momentwhoLine")?.textContent?.trim() ?? null,
    };
  });
  console.log(key, JSON.stringify(info));
  await tv.screenshot({ path: `${OUT}/${key}-abschluss-${MODE}.png` });
  await tvContext.close();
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
