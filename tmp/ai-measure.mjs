import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-ai";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const secret = env.SESSION_SECRET ?? "";
const prisma = new PrismaClient();
const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
if (!nico) throw new Error("Nico fehlt");
const token = randomBytes(32).toString("base64url");
const session = await prisma.session.create({
  data: {
    tokenHash: createHash("sha256").update(`${secret}:${token}`).digest("hex"),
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

const READ = () => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const fs = (el) => (el ? getComputedStyle(el).fontSize : null);
  const q = (sel) => document.querySelector(sel);
  const scene = q(".tvb__scene");
  const doc = document.scrollingElement;
  const out = {
    viewport: [innerWidth, innerHeight],
    scroll: scene ? [scene.scrollHeight, scene.clientHeight] : null,
    doc: doc ? [doc.scrollHeight, innerHeight] : null,
    head: box(q(".tvh__head")),
    date: fs(q(".tvh__date")),
    clock: fs(q(".tvh__clock")),
    sentence: box(q(".tvh__sentence")),
    sentenceFont: fs(q(".tvh__sentence")),
    people: Array.from(document.querySelectorAll(".tvh__person")).map((el) => box(el)),
    personFont: fs(q(".tvh__name")),
    pointsFont: fs(q(".tvh__points")),
    tasks: Array.from(document.querySelectorAll(".tvh__task")).map((el) => box(el)),
    taskFont: fs(q(".tvh__tasktitle")),
    taskMetaFont: fs(q(".tvh__taskmeta")),
    review: box(q(".tvh__review")),
    reviewFont: fs(q(".tvh__review")),
    moment: q(".tvh__moment")?.className ?? null,
    kicker: box(q(".tvh__momentkicker")),
    kickerFont: fs(q(".tvh__momentkicker")),
    title: box(q(".tvh__momenttitle")),
    titleFont: fs(q(".tvh__momenttitle")),
    line: box(q(".tvh__momentline")),
    lineFont: fs(q(".tvh__momentline")),
    who: box(q(".tvh__momentwho")),
    whoFont: fs(q(".tvh__momentwho")),
    whoLine: box(q(".tvh__momentwhoLine")),
    whoLineFont: fs(q(".tvh__momentwhoLine")),
    weekList: box(q(".tvh__weeklist")),
    weekRow: box(q(".tvh__weekrow")),
    weekRowFont: fs(q(".tvh__weekrow")),
    weekMeta: box(q(".tvh__weekmeta")),
    weekMetaFont: fs(q(".tvh__weekmeta")),
    text: q(".tvh__moment")?.innerText?.replace(/\s+/g, " ").trim() ?? null,
  };
  const bottom = Math.max(
    ...[" .tvh__weekmeta", ".tvh__weeklist", ".tvh__momentwhoLine", ".tvh__momentline", ".tvh__momentwho"]
      .map((sel) => document.querySelector(sel))
      .filter(Boolean)
      .map((el) => el.getBoundingClientRect().bottom),
    0,
  );
  out.momentBottom = Math.round(bottom);
  return out;
};

const results = {};

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.addCookies([
    { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  const stage = await page.evaluate(async () => {
    const res = await fetch("/api/tv/buehne", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: "haushalt" }),
    });
    return res.status;
  });
  if (stage !== 200) throw new Error(`Bühne nicht gesetzt: ${stage}`);
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });

  // 1) Wochenkarte (Sonntag 18:00)
  const weekOk = await page.waitForSelector(".tvh__moment--week", { timeout: 10000 }).then(() => true).catch(() => false);
  if (weekOk) {
    await sleep(600);
    results[`${key} wochenkarte`] = await page.evaluate(READ);
    await page.screenshot({ path: `${OUT}/${key}-wochenkarte.png` });
    await page.waitForSelector(".tvh__moment--week", { state: "detached", timeout: 12000 }).catch(() => {});
  }
  await sleep(400);

  // 2) Normale Bühne
  results[`${key} buehne`] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-buehne.png` });

  // 3) Rückblick: Heute, dann Diese Woche
  await page.click(".tvh__review");
  await page.waitForSelector(".tvh__moment--review", { timeout: 4000 });
  await sleep(500);
  results[`${key} rueckblick-heute`] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-rueckblick-heute.png` });
  await page.click(".tvh__moment--review");
  await sleep(400);
  results[`${key} rueckblick-woche`] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-rueckblick-woche.png` });
  await page.click(".tvh__moment--review");
  await sleep(400);
  results[`${key} rueckblick-zu`] = await page.evaluate(() => ({
    offen: Boolean(document.querySelector(".tvh__moment")),
    knopf: Boolean(document.querySelector(".tvh__review")),
  }));

  // 4) Tagesabschluss mit Rest – über die Marke nachgeholt
  const restPatch = {
    mustCount: 0,
    clearedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  };
  let stamp = 0;
  await page.route("**/api/tv/haushalt", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    stamp += 1;
    await route.fulfill({ json: { stamp: `rest-${stamp}`, view: { ...body.view, ...restPatch } } });
  });
  await page.evaluate(() => localStorage.removeItem("hb-tv-close"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });
  const restOk = await page.waitForSelector(".tvh__moment--rest", { timeout: 8000 }).then(() => true).catch(() => false);
  results[`${key} abschluss-rest`] = { sichtbar: restOk, ...(restOk ? await page.evaluate(READ) : {}) };
  if (restOk) {
    await sleep(500);
    results[`${key} abschluss-rest`] = await page.evaluate(READ);
    await page.screenshot({ path: `${OUT}/${key}-tagesabschluss.png` });
    await page.waitForSelector(".tvh__moment", { state: "detached", timeout: 12000 }).catch(() => {});
    await sleep(600);
    results[`${key} abschluss-rest-weg`] = await page.evaluate(() => ({
      moment: Boolean(document.querySelector(".tvh__moment")),
      marker: localStorage.getItem("hb-tv-close"),
    }));
    // Nicht noch einmal am selben Tag
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".tvh", { timeout: 20000 });
    await sleep(3500);
    results[`${key} abschluss-nicht-wieder`] = await page.evaluate(() => ({
      moment: Boolean(document.querySelector(".tvh__moment")),
    }));
  }

  // 5) „Heute geschafft“ ohne Rest
  await page.unroute("**/api/tv/haushalt");
  const allPatch = {
    mustCount: 0,
    openCount: 0,
    clearedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  };
  stamp = 0;
  await page.route("**/api/tv/haushalt", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    stamp += 1;
    await route.fulfill({ json: { stamp: `all-${stamp}`, view: { ...body.view, ...allPatch } } });
  });
  await page.evaluate(() => localStorage.removeItem("hb-tv-close"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });
  const allOk = await page.waitForSelector(".tvh__moment--all", { timeout: 8000 }).then(() => true).catch(() => false);
  if (allOk) {
    await sleep(500);
    results[`${key} heute-geschafft`] = await page.evaluate(READ);
    await page.screenshot({ path: `${OUT}/${key}-heute-geschafft.png` });
  } else {
    results[`${key} heute-geschafft`] = { sichtbar: false };
  }
  await page.unroute("**/api/tv/haushalt");

  await context.close();
}

await page0Reset();

async function page0Reset() {
  const context = await browser.newContext();
  await context.addCookies([
    { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/" },
  ]);
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    await fetch("/api/tv/buehne", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: "heute" }),
    });
  });
  await context.close();
}

await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
for (const [name, value] of Object.entries(results)) console.log(name, JSON.stringify(value));
