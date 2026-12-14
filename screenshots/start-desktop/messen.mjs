/**
 * Startseite am Rechner: drei Größen, echte Daten, echte Bilder.
 * Misst Scrollhöhe, Überlappungen, abgeschnittenen Text und kleine Ziele.
 * Braucht `embedded-postgres` (wie screenshots/fp-show/treiber.mjs).
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import EmbeddedPostgres from "embedded-postgres";

const APP_PORT = 3119;
const DB_PORT = 55450;
const BASE = `http://127.0.0.1:${APP_PORT}`;
const OUT = "screenshots/start-desktop";
const SECRET = "start-desktop-pruefung-32-zeichen-lang";

mkdirSync(OUT, { recursive: true });
process.env.DATABASE_URL = `postgresql://postgres:password@127.0.0.1:${DB_PORT}/postgres?schema=public`;
process.env.SESSION_SECRET = SECRET;

const pg = new EmbeddedPostgres({
  databaseDir: "./tmp/pgdata-start",
  user: "postgres",
  password: "password",
  port: DB_PORT,
  persistent: false,
});
await pg.initialise();
await pg.start();
execFileSync("node", ["node_modules/prisma/build/index.js", "db", "push", "--skip-generate"], {
  env: process.env,
  stdio: ["ignore", "ignore", "inherit"],
});
execFileSync("node", ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], {
  env: process.env,
  stdio: ["ignore", "ignore", "inherit"],
});

const app = spawn("node", ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(APP_PORT)], {
  env: { ...process.env, NODE_ENV: "production" },
  stdio: ["ignore", "pipe", "pipe"],
});
app.stderr.on("data", (chunk) => process.stderr.write(chunk));

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${BASE}/api/health`)).ok) break;
  } catch {
    // Server startet noch.
  }
  await new Promise((r) => setTimeout(r, 1000));
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
const person =
  (await prisma.person.findFirst({ where: { role: "ADMIN", active: true } })) ??
  (await prisma.person.findFirst({ where: { active: true } }));
if (!person) throw new Error("Keine Person im Seed.");
const token = randomBytes(32).toString("base64url");
await prisma.session.create({
  data: {
    tokenHash: createHash("sha256").update(`${SECRET}:${token}`).digest("hex"),
    personId: person.id,
    role: person.role,
    expiresAt: new Date(Date.now() + 3600_000),
  },
});
await prisma.$disconnect();

const browser = await chromium.launch({
  env: {
    ...process.env,
    LD_LIBRARY_PATH: `${process.cwd()}/tmp/chromedeps/usr/lib/x86_64-linux-gnu`,
    FONTCONFIG_FILE: `${process.cwd()}/tmp/fonts/fonts.conf`,
  },
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await context.addCookies([
  { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
]);

const measure = () =>
  (() => {
    const blocks = [
      ".deskrail",
      ".start__head",
      ".start__tvopen",
      ".start__hero",
      ".start__grid",
      ".start__strips",
      ".bottomnav",
    ];
    const visible = (el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const rects = blocks
      .map((sel) => ({ sel, el: document.querySelector(sel) }))
      .filter((x) => x.el && visible(x.el))
      .map((x) => ({ sel: x.sel, r: x.el.getBoundingClientRect() }));

    const overlaps = [];
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i].r;
        const b = rects[j].r;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 0 && h > 0 && w * h > 4) {
          overlaps.push({ a: rects[i].sel, b: rects[j].sel, px: Math.round(w * h) });
        }
      }
    }

    const clipped = [];
    for (const el of document.querySelectorAll("main *")) {
      if (!(el instanceof HTMLElement) || !visible(el)) continue;
      if (el.closest(".visually-hidden") || el.classList.contains("visually-hidden")) continue;
      // Nur Elemente mit eigenem Text prüfen; Behälter erben den Text der Kinder.
      const ownText = [...el.childNodes].some(
        (n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0,
      );
      if (!ownText && el.children.length > 0) continue;
      const text = (el.innerText ?? "").trim();
      if (!text) continue;
      const cs = getComputedStyle(el);
      if (!["hidden", "clip", "auto", "scroll"].includes(cs.overflow) && !["hidden", "clip"].includes(cs.overflowY)) continue;
      const dx = el.scrollWidth - el.clientWidth;
      const dy = el.scrollHeight - el.clientHeight;
      if (dx > 1 || dy > 1) {
        clipped.push({
          cls: `${el.tagName.toLowerCase()}.${String(el.className).split(" ").filter(Boolean).slice(0, 2).join(".")}`,
          text: text.slice(0, 70),
          dx,
          dy,
        });
      }
    }

    const smallTargets = [];
    for (const el of document.querySelectorAll("main a, main button")) {
      if (!(el instanceof HTMLElement) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) {
        smallTargets.push({ text: el.innerText.trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }

    window.scrollTo(0, 9999);
    return {
      viewport: { w: innerWidth, h: innerHeight },
      scrollHeight: document.documentElement.scrollHeight,
      scrollYAfterTry: window.scrollY,
      overlaps,
      clipped,
      smallTargets,
      bottomNav: document.querySelector(".bottomnav") ? getComputedStyle(document.querySelector(".bottomnav")).display : "none",
      tvStrip: document.querySelector(".start__tv") ? getComputedStyle(document.querySelector(".start__tv")).display : "none",
      tvButton: document.querySelector(".start__tvopen") ? getComputedStyle(document.querySelector(".start__tvopen")).display : "none",
      rail: document.querySelector(".deskrail") ? getComputedStyle(document.querySelector(".deskrail")).display : "none",
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family).slice(0, 4),
    };
  })();

const results = {};
const sizes = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "handy", width: 390, height: 844 },
];

for (const size of sizes) {
  const page = await context.newPage();
  await page.setViewportSize({ width: size.width, height: size.height });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector(".start", { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  results[size.name] = await page.evaluate(measure);
  await page.screenshot({ path: `${OUT}/${size.name}.png` });
  if (size.name === "1440x900") {
    await page.getByRole("button", { name: "Am TV zeigen" }).click();
    await page.waitForSelector("dialog[open]");
    results.dialog = await page.evaluate(() => {
      const d = document.querySelector("dialog[open]");
      const r = d.getBoundingClientRect();
      return {
        open: true,
        rect: { w: Math.round(r.width), h: Math.round(r.height) },
        buttons: d.querySelectorAll("button").length,
        clipped: [...d.querySelectorAll("*")]
          .filter((el) => {
            if (!(el instanceof HTMLElement)) return false;
            const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
            return own && el.scrollHeight > el.clientHeight + 1;
          })
          .map((el) => ({
            cls: `${el.tagName.toLowerCase()}.${String(el.className).split(" ").filter(Boolean).slice(0, 2).join(".")}`,
            text: el.innerText.trim().slice(0, 60),
            dy: el.scrollHeight - el.clientHeight,
          })),
      };
    });
    await page.screenshot({ path: `${OUT}/tv-fenster.png` });
    await page.keyboard.press("Escape");
    results.dialog.closed = !(await page.locator("dialog[open]").count());
  }
  await page.close();
}

writeFileSync(`${OUT}/messung.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));

await browser.close();
app.kill("SIGTERM");
await pg.stop();
