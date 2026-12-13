/**
 * Volle Runde am TV: Ansage → Wurf → Wegwahl → Feld → Minispiel mit Handy-
 * Eingabe und Wetten → Ergebnis mit Platzierung und Taler → nächste Ansage.
 * Misst jede Phase, macht je Phase Screenshots bei 1920×1080 und 1280×720 und
 * vergleicht das Ergebnis am Bild mit dem Serverstand.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import EmbeddedPostgres from "embedded-postgres";

const APP_PORT = 3117;
const DB_PORT = 55445;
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
let appLog = "";
app.stdout.on("data", (d) => (appLog += d.toString()));
app.stderr.on("data", (d) => (appLog += d.toString()));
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
await prisma.$disconnect();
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

const hostCtx = await makeCtx(tokens[0], 390, 844);
const host = await hostCtx.newPage();
await host.goto(`${BASE}/familieparty`, { waitUntil: "domcontentloaded" });
await host.getByRole("button", { name: "FamilieParty starten" }).click();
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
await host.waitForTimeout(800);
await host.getByRole("button", { name: "Runde starten" }).click();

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
const aufnehmen = async (label) => {
  const t = Date.now() - beginn;
  log.push({ t, label });
  for (const tv of tvPages) {
    await tv.page.screenshot({ path: `${OUT}/${tv.name}-${String(log.length).padStart(2, "0")}-${label}.png` });
  }
  console.log("PHASE", t, label);
};
const clickIf = async (page, pattern, timeout = 1200) => {
  const button = page.getByRole("button", { name: pattern }).first();
  if (await button.isVisible().catch(() => false)) {
    await button.click({ timeout }).catch(() => undefined);
    return true;
  }
  return false;
};

let ergebnisBild = null;
let sahMinispiel = false;
let startRunde = 0;
for (let tick = 0; tick < 900; tick += 1) {
  const s = await state(code).catch(() => null);
  if (!s?.familieparty) {
    await new Promise((r) => setTimeout(r, 150));
    continue;
  }
  const fp = s.familieparty;
  const mg = fp.minigame;
  if (!startRunde) startRunde = s.round;
  if (mg?.mode === "tap") sahMinispiel = true;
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
    if (mg?.status === "ergebnis" && mg.mode === "tap") {
      ergebnisBild = await tvPages[0].page.evaluate(() => ({
        winner: document.querySelector(".fp-game__winner")?.textContent ?? "",
        rows: [...document.querySelectorAll(".fp-game__result li")].map((li) => li.textContent?.trim() ?? ""),
        kicker: document.querySelector(".fp-tv__kicker")?.textContent ?? "",
        titel: document.querySelector(".fp-tv__title")?.textContent ?? "",
        hint: document.querySelector(".fp-game__hint")?.textContent ?? "",
      }));
      console.log("ERGEBNIS-BILD", JSON.stringify(ergebnisBild));
    }
  }
  // Ziel erreicht: Minispiel-Ergebnis war da und die nächste Ansage läuft.
  if (sahMinispiel && ergebnisBild && s.phase === "wurf" && !mg) break;

  const turnPage = phones.get(fp.turnId) ?? host;

  if (mg?.status === "auswahl") {
    const chooser = phones.get(mg.chooserId ?? fp.turnId) ?? host;
    const card = chooser.locator(".fp-choice__card").first();
    if (await card.isVisible().catch(() => false)) await card.click({ timeout: 1500 }).catch(() => undefined);
  } else if (mg?.status === "wetten") {
    for (const page of phones.values()) await clickIf(page, /Wette setzen/i, 1500);
  } else if (mg?.status === "lauf") {
    const tapPage = phones.get(mg.teamDefinitions?.[0]?.members?.[0] ?? fp.turnId) ?? turnPage;
    for (let i = 0; i < 4; i += 1) {
      if (await clickIf(tapPage, /JETZT TIPPEN|TIPPEN/i, 1500)) continue;
      if (await clickIf(tapPage, /Abgeben|Fertig|Bestätigen|Tippen/i, 1500)) break;
      break;
    }
  } else if (!mg && s.phase === "wurf") {
    await clickIf(turnPage, /Würfeln/i);
  } else if (!mg && s.phase === "gabelung") {
    await clickIf(turnPage, /Hauptweg|Abkürzung/i);
  } else if (!mg && s.phase === "feld") {
    await clickIf(turnPage, /Weiter/i);
  }
  await new Promise((r) => setTimeout(r, 200));
}

const wechsel = log.slice(1).map((entry, index) => ({
  von: log[index].label,
  nach: entry.label,
  ms: entry.t - log[index].t,
}));
const maxPause = Math.max(0, ...wechsel.map((w) => w.ms));
console.log("PROTOKOLL", JSON.stringify(wechsel));
console.log("MAX-PAUSE", maxPause, "PHASEN", log.length);
console.log("BILD", JSON.stringify(ergebnisBild));
const ende = await state(code);
console.log(
  "SERVER",
  JSON.stringify({
    phase: ende.phase,
    round: ende.round,
    turn: ende.familieparty?.turnId,
    coins: ende.familieparty?.coins,
    minigame: ende.familieparty?.minigame
      ? {
          status: ende.familieparty.minigame.status,
          rows: ende.familieparty.minigame.result?.rows ?? ende.familieparty.minigame.results ?? null,
        }
      : null,
  }),
);
console.log("ENDE", JSON.stringify({ dauerMs: Date.now() - beginn }));
writeFileSync(`${OUT}/protokoll.json`, JSON.stringify({ log, wechsel, maxPause, ergebnisBild }, null, 2));

await browser.close();
app.kill("SIGTERM");
await pg.stop().catch(() => undefined);
process.exit(0);
