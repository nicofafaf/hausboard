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

const counters = async (page) =>
  page.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    return {
      status: res.status,
      loads: Number(res.headers.get("x-hb-loads") ?? "-1"),
      hits: Number(res.headers.get("x-hb-hits") ?? "-1"),
      live: res.headers.get("x-hb-live"),
      etag: res.headers.get("etag"),
    };
  });

const stageContext = await browser.newContext();
await stageContext.addCookies([cookie]);
const stagePage = await stageContext.newPage();
await stagePage.goto(BASE, { waitUntil: "domcontentloaded" });
await stagePage.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "haushalt" }),
  });
});
await stageContext.close();

const results = [];
for (const count of [1, 3, 5]) {
  const pages = [];
  for (let i = 0; i < count; i += 1) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await context.addCookies([cookie]);
    const page = await context.newPage();
    await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".tvh", { timeout: 20000 });
    pages.push({ context, page });
  }
  await sleep(3000);
  const before = await counters(pages[0].page);
  const etags = new Set();
  const t0 = Date.now();
  await sleep(10000);
  const after = await counters(pages[0].page);
  const seconds = (Date.now() - t0) / 1000;
  const sample = await Promise.all(pages.map((entry) => counters(entry.page)));
  for (const entry of sample) etags.add(entry.etag);
  const rows = {
    tvs: count,
    seconds,
    loadsBefore: before.loads,
    loadsAfter: after.loads,
    evaluations: after.loads - before.loads,
    perSecond: Number(((after.loads - before.loads) / seconds).toFixed(2)),
    hits: after.hits - before.hits,
    etags: Array.from(etags),
    liveHeaders: sample.map((entry) => entry.live),
  };
  results.push(rows);
  for (const entry of pages) await entry.context.close();
  await sleep(1500);
}

const resetContext = await browser.newContext();
await resetContext.addCookies([cookie]);
const resetPage = await resetContext.newPage();
await resetPage.goto(BASE, { waitUntil: "domcontentloaded" });
await resetPage.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "heute" }),
  });
});
await resetContext.close();

await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
for (const row of results) console.log(JSON.stringify(row));
