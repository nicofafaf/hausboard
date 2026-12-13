import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-ai";
const MODE = process.argv[2] ?? "1920";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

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
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await context.addCookies([
  { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
]);
const page = await context.newPage();
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "haushalt" }),
  });
});

const READ = () => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const fs = (el) => (el ? getComputedStyle(el).fontSize : null);
  const q = (sel) => document.querySelector(sel);
  const scene = q(".tvb__scene");
  return {
    scroll: scene ? [scene.scrollHeight, scene.clientHeight] : null,
    head: box(q(".tvh__head")),
    sentence: box(q(".tvh__sentence")),
    sentenceFont: fs(q(".tvh__sentence")),
    people: Array.from(document.querySelectorAll(".tvh__person")).map((el) => box(el)),
    tasks: Array.from(document.querySelectorAll(".tvh__task")).map((el) => box(el)),
    taskFont: fs(q(".tvh__tasktitle")),
    review: box(q(".tvh__review")),
    kicker: box(q(".tvh__momentkicker")),
    kickerFont: fs(q(".tvh__momentkicker")),
    line: box(q(".tvh__momentline")),
    lineFont: fs(q(".tvh__momentline")),
    weekList: box(q(".tvh__weeklist")),
    weekRow: box(q(".tvh__weekrow")),
    weekRowFont: fs(q(".tvh__weekrow")),
    weekMeta: box(q(".tvh__weekmeta")),
    weekMetaFont: fs(q(".tvh__weekmeta")),
    text: q(".tvh__moment")?.innerText?.replace(/\s+/g, " ").trim() ?? null,
  };
};

if (MODE === "1920") {
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });
  await sleep(1500);
  console.log("1920 buehne", JSON.stringify(await page.evaluate(READ)));
  await page.click(".tvh__review");
  await page.waitForSelector(".tvh__moment--review", { timeout: 4000 });
  await sleep(600);
  console.log("1920 rueckblick-heute", JSON.stringify(await page.evaluate(READ)));
  await page.screenshot({ path: `${OUT}/1920x1080-rueckblick-heute.png` });
  await page.click(".tvh__moment--review");
  await sleep(400);
  console.log("1920 rueckblick-woche", JSON.stringify(await page.evaluate(READ)));
  await page.screenshot({ path: `${OUT}/1920x1080-rueckblick-woche.png` });
  await page.click(".tvh__moment--review");
  await sleep(400);
  console.log("1920 rueckblick-zu", JSON.stringify(await page.evaluate(() => ({
    offen: Boolean(document.querySelector(".tvh__moment")),
    knopf: Boolean(document.querySelector(".tvh__review")),
  }))));
}

if (MODE === "catchup") {
  await page.route("**/api/tv/haushalt", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({
      json: {
        stamp: `catch-${Math.random()}`,
        view: { ...body.view, mustCount: 0, clearedAt: new Date(Date.now() - 2 * 3600_000).toISOString() },
      },
    });
  });
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });
  const weekFirst = await page.waitForSelector(".tvh__moment", { timeout: 6000 }).then(() => true).catch(() => false);
  console.log("ERSTES_MOMENT", weekFirst);
  const restOk = await page.waitForSelector(".tvh__moment--rest", { timeout: 12000 }).then(() => true).catch(() => false);
  console.log("NACHGEHOLT", restOk);
  if (restOk) {
    await sleep(400);
    console.log("WAEHREND", JSON.stringify(await page.evaluate(() => ({
      week: Boolean(document.querySelector(".tvh__moment--week")),
      rest: Boolean(document.querySelector(".tvh__moment--rest")),
      marker: localStorage.getItem("hb-tv-close"),
    }))));
    await page.waitForSelector(".tvh__moment--rest", { state: "detached", timeout: 14000 }).catch(() => {});
    await sleep(300);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".tvh", { timeout: 20000 });
    const again = await page.waitForSelector(".tvh__moment--rest", { timeout: 6000 }).then(() => true).catch(() => false);
    console.log("ZWEITES_MAL", again);
  }
}

await page.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "heute" }),
  });
});
await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
