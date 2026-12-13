import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-aq";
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

const longestRow = await prisma.task.findFirst({
  where: { archivedAt: null, deletedAt: null },
  orderBy: { title: "desc" },
  select: { title: true },
});
const allTitles = await prisma.task.findMany({ where: { archivedAt: null, deletedAt: null }, select: { title: true } });
const longestTitle = allTitles.map((t) => t.title).sort((a, b) => b.length - a.length)[0] ?? "";
console.log("LAENGSTER", longestTitle.length, JSON.stringify(longestTitle));

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

const READ = (longest) => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const fs = (el) => (el ? getComputedStyle(el).fontSize : null);
  const q = (sel) => document.querySelector(sel);
  const doc = document.scrollingElement;
  const nexts = Array.from(document.querySelectorAll(".tvh__nexttask"));
  const probe = nexts[0];
  let longestFit = null;
  if (probe) {
    const clone = probe.cloneNode(true);
    clone.textContent = longest;
    clone.style.cssText =
      "position:absolute;visibility:hidden;display:block;width:" +
      probe.clientWidth +
      "px;height:auto;font-size:" +
      getComputedStyle(probe).fontSize +
      ";line-height:" +
      getComputedStyle(probe).lineHeight +
      ";font-family:" +
      getComputedStyle(probe).fontFamily +
      ";";
    document.body.appendChild(clone);
    const h = clone.getBoundingClientRect().height;
    const lh = parseFloat(getComputedStyle(probe).lineHeight);
    clone.remove();
    longestFit = { width: probe.clientWidth, height: Math.round(h), lines: Math.round(h / lh), fits2: h <= lh * 2 + 1 };
  }
  return {
    viewport: [innerWidth, innerHeight],
    scroll: doc ? [doc.scrollHeight, innerHeight] : null,
    noScroll: doc ? doc.scrollHeight === innerHeight : null,
    sentenceFont: fs(q(".tvh__sentence")),
    sentence: box(q(".tvh__sentence")),
    personRow: box(q(".tvh__person")),
    personRows: Array.from(document.querySelectorAll(".tvh__person")).map((el) => box(el)),
    names: Array.from(document.querySelectorAll(".tvh__name")).map((el) => el.textContent?.trim()),
    next: nexts.map((el) => ({
      rect: box(el),
      font: getComputedStyle(el).fontSize,
      text: el.textContent?.trim(),
      chars: (el.textContent ?? "").trim().length,
      cut: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
      lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
    })),
    longestFit,
    tasks: Array.from(document.querySelectorAll(".tvh__task")).map((el) => box(el)),
    taskMetaCut: Array.from(document.querySelectorAll(".tvh__taskmeta")).map(
      (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
    ),
    review: box(q(".tvh__review")),
    lowest: Math.round(
      Math.max(
        0,
        ...Array.from(document.querySelectorAll(".tvh__person, .tvh__task, .tvh__review, .tvh__sentence, .tvh__head")).map(
          (el) => el.getBoundingClientRect().bottom,
        ),
      ),
    ),
  };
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
  await page.evaluate(async () => {
    await fetch("/api/tv/buehne", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: "haushalt" }),
    });
  });
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 20000 });
  await sleep(1800);
  results[key] = await page.evaluate(READ, longestTitle);
  results[key].longestTitle = longestTitle;
  await page.screenshot({ path: `${OUT}/${key}-normal.png` });
  await page.click(".tvh__review");
  await sleep(500);
  await page.screenshot({ path: `${OUT}/${key}-rueckblick.png` });
  results[key].reviewScroll = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  await context.close();
}

const context = await browser.newContext();
await context.addCookies([{ name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/" }]);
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

await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
for (const [name, value] of Object.entries(results)) console.log(name, JSON.stringify(value));
