import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const SNAP = "tmp/aj-snapshot.json";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const prisma = new PrismaClient();
const mark = new Date();

const rows = await prisma.task.findMany({
  select: { id: true, rhythm: true, dueOn: true, cadence: true, monthsCsv: true, seasonFrom: true, seasonTo: true },
});
writeFileSync(SNAP, JSON.stringify(rows));
console.log("SNAPSHOT", rows.length);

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

await prisma.task.updateMany({ data: { rhythm: "weekly", dueOn: null } });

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

console.log("NACH_UMSTELLEN", JSON.stringify(await state()));

let done = 0;
for (let round = 0; round < 45; round += 1) {
  const now = await state();
  if (now.open === 0) break;
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  const row = phone.locator(".hausrow__main").first();
  if (!(await row.count())) break;
  await row.click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 10000 });
  await sleep(200);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(600);
}
console.log("ERLEDIGT", done, JSON.stringify(await state()));

// Jetzt den TV ansehen: ohne gestellte Daten.
const tv = await context.newPage();
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".tvh", { timeout: 20000 });
await sleep(2500);
console.log(
  "TV",
  JSON.stringify(
    await tv.evaluate(() => ({
      moment: document.querySelector(".tvh__moment")?.className ?? null,
      sentence: document.querySelector(".tvh__sentence")?.textContent?.trim() ?? null,
      empty: document.querySelector(".tvh__empty")?.textContent?.trim() ?? null,
      marker: localStorage.getItem("hb-tv-close"),
    })),
  ),
);
await tv.screenshot({ path: "screenshots/runde-aj/1920x1080-echte-null.png" });

// Zurück: Erledigungen weg, Rhythmen wie vorher.
const removed = await prisma.taskCompletion.deleteMany({ where: { createdAt: { gte: mark } } });
for (const row of JSON.parse(readFileSync(SNAP, "utf8"))) {
  await prisma.task.update({
    where: { id: row.id },
    data: {
      rhythm: row.rhythm,
      dueOn: row.dueOn,
      cadence: row.cadence,
      monthsCsv: row.monthsCsv,
      seasonFrom: row.seasonFrom,
      seasonTo: row.seasonTo,
    },
  });
}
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
