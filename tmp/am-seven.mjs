import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3008";
const OUT = "screenshots/runde-am";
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
const cookie = { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" };

// So viele Zeilen zeigt die Komponente je Schirm (peopleLimit).
const LIMIT = { "1920x1080": 4, "1280x720": 3, "900x600": 3 };
const ROWS = { "1920x1080": 2, "1280x720": 1, "900x600": 1 };

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.addCookies([cookie]);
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
  const info = await page.evaluate(
    ({ limit, rows }) => {
      const people = document.querySelector(".tvh__people");
      const first = people?.querySelector(".tvh__person");
      const list = document.querySelector(".tvh__tasks");
      if (!people || !first) return { error: "keine Person" };
      while (people.querySelectorAll(".tvh__person").length < limit) {
        const clone = first.cloneNode(true);
        const name = clone.querySelector(".tvh__name");
        if (name) name.textContent = `Person ${people.querySelectorAll(".tvh__person").length + 1}`;
        people.appendChild(clone);
      }
      if (list) {
        list.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
        const items = Array.from(list.children);
        for (const item of items.slice(rows)) item.remove();
      }
      const boxes = Array.from(document.querySelectorAll(".tvh__person")).map((el) => {
        const r = el.getBoundingClientRect();
        return [Math.round(r.y), Math.round(r.height)];
      });
      const taskBoxes = Array.from(document.querySelectorAll(".tvh__task")).map((el) => Math.round(el.getBoundingClientRect().height));
      const review = document.querySelector(".tvh__review")?.getBoundingClientRect();
      const lowest = Math.max(...Array.from(document.querySelectorAll(".tvh__person, .tvh__task, .tvh__review")).map((el) => el.getBoundingClientRect().bottom));
      return {
        people: boxes.length,
        rows: boxes,
        listRows: taskBoxes,
        listTitle: document.querySelector(".tvh__tasktitle")?.getBoundingClientRect().height ?? null,
        listMeta: document.querySelector(".tvh__taskmeta")?.getBoundingClientRect().height ?? null,
        review: review ? [Math.round(review.y), Math.round(review.height)] : null,
        lowest: Math.round(lowest),
        viewport: innerHeight,
      };
    },
    { limit: LIMIT[key], rows: ROWS[key] },
  );
  console.log(key, JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/${key}-sieben.png` });
  await context.close();
}

const reset = await browser.newContext();
await reset.addCookies([cookie]);
const resetPage = await reset.newPage();
await resetPage.goto(BASE, { waitUntil: "domcontentloaded" });
await resetPage.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "heute" }),
  });
});
await reset.close();
await prisma.session.delete({ where: { id: session.id } });
await prisma.$disconnect();
await browser.close();
