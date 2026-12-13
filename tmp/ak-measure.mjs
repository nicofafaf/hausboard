import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-ak";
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
  return {
    viewport: [innerWidth, innerHeight],
    scroll: scene ? [scene.scrollHeight, scene.clientHeight] : null,
    doc: doc ? [doc.scrollHeight, innerHeight] : null,
    head: box(q(".tvh__head")),
    sentence: box(q(".tvh__sentence")),
    sentenceFont: fs(q(".tvh__sentence")),
    people: Array.from(document.querySelectorAll(".tvh__person")).map((el) => box(el)),
    names: Array.from(document.querySelectorAll(".tvh__name")).map((el) => el.textContent?.trim()),
    next: Array.from(document.querySelectorAll(".tvh__nexttask")).map((el) => ({
      rect: box(el),
      font: getComputedStyle(el).fontSize,
      text: el.textContent?.trim(),
      cut: (() => {
        const clone = el.cloneNode(true);
        clone.style.cssText = "position:absolute;visibility:hidden;display:block;width:" + el.clientWidth + "px;height:auto;-webkit-line-clamp:unset;overflow:visible;font-size:" + getComputedStyle(el).fontSize + ";line-height:" + getComputedStyle(el).lineHeight + ";font-family:" + getComputedStyle(el).fontFamily + ";";
        document.body.appendChild(clone);
        const full = clone.getBoundingClientRect().height;
        clone.remove();
        return full > el.clientHeight + 1;
      })(),
      lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
    })),
    none: Array.from(document.querySelectorAll(".tvh__nextnone")).map((el) => ({
      rect: box(el),
      font: getComputedStyle(el).fontSize,
      text: el.textContent?.trim(),
    })),
    tasks: Array.from(document.querySelectorAll(".tvh__task")).map((el) => box(el)),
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
  results[key] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-buehne.png` });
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
