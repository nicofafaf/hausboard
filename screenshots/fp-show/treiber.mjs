/**
 * Eine Runde am TV, von Ansage bis zur nächsten Ansage, mit Handy-Eingabe.
 * Das Minispiel wird über die Dev-Route erzwungen (Glockentakt, reines Tippen).
 * Klicks warten nie auf Navigation; der Zustand kommt aus der API.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import EmbeddedPostgres from "embedded-postgres";

const APP_PORT = 3118;
const DB_PORT = 55446;
const BASE = `http://127.0.0.1:${APP_PORT}`;
const OUT = "screenshots/fp-show";
const SECRET = "show-pruefung-32-zeichen-lang-ok";
mkdirSync(OUT, { recursive: true });
rmSync("./tmp/pgdata-show", { recursive: true, force: true });
process.env.DATABASE_URL = `postgresql://postgres:password@127.0.0.1:${DB_PORT}/postgres?schema=public`;
process.env.SESSION_SECRET = SECRET;
const pg = new EmbeddedPostgres({
  databaseDir: "./tmp/pgdata-show",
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
  env: { ...process.env, NODE_ENV: "production", FP_DEV_ROUTE: "1" },
  stdio: ["ignore", "pipe", "pipe"],
});
for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${BASE}/api/health`)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
const persons = await prisma.person.findMany({ take: 4 });
const tokens = [];
for (const person of persons) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: createHash("sha256").update(`${SECRET}:${token}`).digest("hex"),
      personId: person.id,
      role: person.role,
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  tokens.push(token);
}
console.log("SPIELER", persons.map((p) => p.name).join(", "));

const browser = await chromium.launch({
  env: {
    ...process.env,
    LD_LIBRARY_PATH: `${process.cwd()}/tmp/chromedeps/usr/lib/x86_64-linux-gnu`,
    FONTCONFIG_FILE: `${process.cwd()}/tmp/fonts/fonts.conf`,
    FONTCONFIG_PATH: `${process.cwd()}/tmp/fonts`,
  },
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const makeCtx = async (token, width, height) => {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
  await context.addCookies([
    { name: "hausboard_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
  return context;
};
const state = async (code) => (await fetch(`${BASE}/api/spiele/${code}/state?view=play`)).json();
const fire = async (page, selector) => {
  const el = page.locator(selector).first();
  if (!(await el.count())) return false;
  await el.dispatchEvent("click").catch(() => undefined);
  return true;
};
const fireByText = async (page, pattern) => {
  const el = page.getByRole("button", { name: pattern }).first();
  if (!(await el.count())) return false;
  await el.dispatchEvent("click").catch(() => undefined);
  return true;
};

const hostCtx = await makeCtx(tokens[0], 390, 844);
const host = await hostCtx.newPage();
await host.goto(`${BASE}/familieparty`, { waitUntil: "domcontentloaded" });
await fireByText(host, "FamilieParty starten");
await host.waitForURL(/\/spiele\/familieparty\/\d+/, { timeout: 30000 });
const code = host.url().split("/").pop().replace(/\D/g, "");
console.log("RAUM", code);

const phones = new Map();
for (let i = 0; i < persons.length; i += 1) {
  const page = i === 0 ? host : await (await makeCtx(tokens[i], 390, 844)).newPage();
  if (i > 0) await page.goto(`${BASE}/spiele/familieparty/${code}`, { waitUntil: "domcontentloaded" });
  phones.set(`p:${persons[i].id}`, page);
}
await host.reload({ waitUntil: "domcontentloaded" });
await host.waitForTimeout(600);
await fireByText(host, "Runde starten");

const tvPages = [];
for (const [w, h] of [
  [1920, 1080],
  [1280, 720],
]) {
  const ctx = await makeCtx(tokens[0], w, h);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded" });
  tvPages.push({ name: `${w}x${h}`, page });
}

const log = [];
const beginn = Date.now();
let letzterSchluessel = "";
let erzwungen = false;
let ergebnisBild = null;
let ergebnisServer = null;
const aufnehmen = async (label) => {
  const t = Date.now() - beginn;
  log.push({ t, label });
  for (const tv of tvPages) {
    await tv.page.screenshot({ path: `${OUT}/${tv.name}-${String(log.length).padStart(2, "0")}-${label}.png` });
  }
  console.log("PHASE", t, label);
};

let ende = null;
for (let tick = 0; tick < 500; tick += 1) {
  const s = await state(code).catch(() => null);
  if (!s?.familieparty) {
    await new Promise((r) => setTimeout(r, 120));
    continue;
  }
  const fp = s.familieparty;
  const mg = fp.minigame;
  const schluessel = [s.phase, mg?.status ?? "-", mg?.id ?? "-", s.round, fp.turnId].join("|");
  if (schluessel !== letzterSchluessel) {
    letzterSchluessel = schluessel;
    const label = mg
      ? `minispiel-${mg.status}`
      : s.phase === "wurf"
        ? "ansage-wurf"
        : s.phase === "gabelung"
          ? "wegwahl"
          : s.phase === "feld"
            ? "feld"
            : s.phase;
    await aufnehmen(`${s.round}-${label}`);
    if (mg?.status === "ergebnis") {
      await new Promise((r) => setTimeout(r, 400));
      for (const tv of tvPages) {
        await tv.page.screenshot({ path: `${OUT}/${tv.name}-tafel.png` });
      }
      ergebnisBild = await tvPages[0].page.evaluate(() => {
        const tafel = document.querySelector(".fp-ergebnis");
        const rows = [...document.querySelectorAll(".fp-ergebnis__zeile")].map((li) => li.textContent?.trim() ?? "");
        let minFont = 999;
        for (const el of tafel?.querySelectorAll("*") ?? []) {
          const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim()).join("").trim();
          if (!own) continue;
          const px = parseFloat(getComputedStyle(el).fontSize);
          if (px >= 1 && px < minFont) minFont = px;
        }
        return {
          tafel: tafel?.innerText.slice(0, 500) ?? "",
          rows,
          minFont,
          scrollH: document.documentElement.scrollHeight,
          innerH: window.innerHeight,
          kicker: document.querySelector(".fp-tv__kicker")?.textContent ?? "",
        };
      });
      ergebnisServer = { ranking: mg.result?.ranking ?? null, coins: fp.coins };
      console.log("ERGEBNIS-BILD", JSON.stringify(ergebnisBild));
      console.log("ERGEBNIS-SERVER", JSON.stringify(ergebnisServer));
      // Tafel vier Sekunden stehen lassen, dann den Wechsel abwarten.
      await new Promise((r) => setTimeout(r, 4400));
      for (const tv of tvPages) {
        await tv.page.screenshot({ path: `${OUT}/${tv.name}-wechsel.png` });
      }
      for (let i = 0; i < 40; i += 1) {
        const weg = await tvPages[0].page.evaluate(() => !document.querySelector(".fp-ergebnis"));
        if (weg) break;
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  }
  // Ziel: nach dem Tipp-Ergebnis ist die nächste Ansage da.
  if (ergebnisBild && s.phase === "wurf" && !mg) {
    ende = s;
    break;
  }

  const turnPage = phones.get(fp.turnId) ?? host;

  if (!erzwungen && s.phase === "wurf") {
    // Minispiel erzwingen: reines Tippen, reproduzierbar.
    await fetch(`${BASE}/dev/familieparty?code=${code}&a=minigame&spiel=glockentakt&only=tv`).catch(() => undefined);
    erzwungen = true;
    console.log("ERZWUNGEN glockentakt");
  } else if (mg?.status === "wetten") {
    for (const page of phones.values()) await fireByText(page, "Wette setzen");
  } else if (mg?.status === "lauf") {
    // Ein Tipp pro Takt, nie mehrere Klicks hintereinander.
    for (const page of phones.values()) await fireByText(page, "JETZT TIPPEN");
  } else if (!mg && s.phase === "feld") {
    await fireByText(turnPage, "Weiter");
  }
  await new Promise((r) => setTimeout(r, 120));
}

const wechsel = log.slice(1).map((entry, index) => ({
  von: log[index].label,
  nach: entry.label,
  ms: entry.t - log[index].t,
}));
const maxPause = Math.max(0, ...wechsel.map((w) => w.ms));
console.log("PROTOKOLL", JSON.stringify(wechsel));
console.log("MAX-PAUSE", maxPause, "PHASEN", log.length);
console.log("ENDE", JSON.stringify({ phase: ende?.phase ?? null, round: ende?.round ?? null, turn: ende?.familieparty?.turnId ?? null }));

// Datenbank: Taler werden erst am Partie-Ende gutgeschrieben (§ taler.ts).
const dbTaler = await prisma.talerEntry.findMany({ select: { amount: true } }).catch(() => []);
console.log("DB-TALER-EINTRAEGE", dbTaler.length);
await prisma.$disconnect();
writeFileSync(`${OUT}/protokoll.json`, JSON.stringify({ log, wechsel, maxPause, ergebnisBild, ergebnisServer }, null, 2));

await browser.close();
app.kill("SIGTERM");
await pg.stop().catch(() => undefined);
process.exit(0);
