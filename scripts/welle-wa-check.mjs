#!/usr/bin/env node
/**
 * Welle W-A – Spiel-Chronik (M1), Rekordbuch (M2) und Ruhmesregal (M3).
 *
 * Playwright-Belege im Muster „Wenn ich …, und …, dann …“:
 *   1. Wenn noch keine Partie gespielt wurde, und ich das Ruhmesregal am
 *      Handy öffne, dann steht dort ruhig „Noch leer.“ in Regal und Rekordbuch.
 *   2. Wenn eine beendete Partie in der Chronik steht, und ich den TV-Hub
 *      Spiele öffne, dann nennt er sie als „Letzte Partie“ mit Sieger und
 *      Datum (1920×1080 und 1280×720, Text ≥ 28 px, kein Scrollen).
 *   3. Wenn in dieser Woche Partien gespielt wurden, und ich den
 *      Sonntagsrückblick am Handy öffne, dann steht unter „Gespielt“ jede
 *      Partie mit Datum, Sieger und Teilnehmern; Gäste fehlen.
 *   4. Wenn eine Person Auszeichnungen, Missionen und Titel hat, und ich das
 *      Ruhmesregal öffne, dann stehen sie in den sechs Figuren-Fächern mit
 *      Zähler und letztem Datum, ohne Countdown; im Rekordbuch stehen die
 *      Bestwerte je Person mit Datum (Text ≥ 16 px, kein waagerechtes Scrollen).
 *
 * Die Schreibwege selbst (Chronik-Ablage, Rekordbuch, Ruhm) prüfen die
 * Vitest-Dateien lib/spiele/*.test.ts; hier wird die sichtbare Wirkung mit
 * Zeilen in derselben Datenbank belegt, die der Server nutzt. Die Prüfzeilen
 * (Kennung „wa-check:“ bzw. Personen „wa-…“) werden am Ende wieder entfernt.
 *
 * Aufruf über `npm run check:tv -- --only=welle-wa-check`.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const AUTH_STATE = process.env.AUTH_STATE ?? "/tmp/auth-state.json";
const OUT = path.join(process.cwd(), "screenshots", "welle-wa");

const prisma = new PrismaClient();
const report = { generatedAt: new Date().toISOString(), base: BASE, ok: true, failures: [], checks: {} };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};
const check = (key, ok, detail = "") => {
  report.checks[key] = { ok, detail };
  console.log(`${ok ? "OK  " : "FEHL"} ${key}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fail(key, detail);
};

const tz = "Europe/Berlin";
const tagKurz = (date) => date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", timeZone: tz });
const tagLang = (date) =>
  date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: tz });
const dayKey = (date) =>
  new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: tz }).format(date);

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const SIGNATURES = { chronicle: "wa-check:", record: "wa-check:", honor: "wa-" };

async function aufraeumen() {
  await prisma.gameChronicle.deleteMany({ where: { ref: { startsWith: SIGNATURES.chronicle } } });
  await prisma.gameRecord.deleteMany({ where: { ref: { startsWith: SIGNATURES.record } } });
  await prisma.honor.deleteMany({ where: { personId: { startsWith: SIGNATURES.honor } } });
}

async function seed(now, weekEntry) {
  await prisma.gameChronicle.create({
    data: {
      ref: "wa-check:familyparty:1",
      game: "familieparty",
      playedAt: now,
      durationSec: 1_800,
      winnerName: "Nico",
      result: "Partie beendet",
      participants: [
        { personId: "wa-nico", name: "Nico", score: 12, rolle: null },
        { personId: "wa-selina", name: "Selina", score: 9, rolle: null },
      ],
      summary: { rounds: 8, winnerIds: ["wa-nico"], awards: [] },
    },
  });
  if (weekEntry) {
    await prisma.gameChronicle.create({
      data: {
        ref: "wa-check:activity:1",
        game: "activity",
        playedAt: weekEntry,
        durationSec: 900,
        winnerName: "Selina",
        result: "Brettrunde beendet",
        participants: [
          { personId: "wa-selina", name: "Selina", score: 7, rolle: null },
          { personId: "wa-nico", name: "Nico", score: 5, rolle: null },
        ],
        summary: { modus: "brett", winnerIds: ["wa-selina"] },
      },
    });
  }
  await prisma.gameRecord.createMany({
    data: [
      {
        game: "familieparty",
        metric: "familieparty:glockentakt",
        personId: "wa-nico",
        personName: "Nico",
        value: 12,
        unit: "Treffer",
        better: "higher",
        achievedAt: now,
        ref: "wa-check:r1",
      },
      {
        game: "activity",
        metric: "activity:brettrunde",
        personId: "wa-selina",
        personName: "Selina",
        value: 7,
        unit: "Punkte",
        better: "higher",
        achievedAt: now,
        ref: "wa-check:r2",
      },
    ],
  });
  const firstAt = new Date(now.getTime() - 7 * 24 * 3600_000);
  await prisma.honor.createMany({
    data: [
      { personId: "wa-nico", personName: "Nico", figure: "wettmeister", kind: "title", title: "Partiesieger", game: "familieparty", count: 3, firstAt, lastAt: now },
      { personId: "wa-nico", personName: "Nico", figure: "chronistin", kind: "title", title: "Chronistin", game: null, count: 5, firstAt, lastAt: now },
      { personId: "wa-selina", personName: "Selina", figure: "talerhueter", kind: "award", title: "Meiste Taler", game: "familieparty", count: 2, firstAt, lastAt: now },
      { personId: "wa-lukas", personName: "Lukas", figure: "mondwaechter", kind: "mission", title: "Zwei Sicherungen sollen durchbrennen.", game: "nullstunde", count: 1, firstAt, lastAt: now },
    ],
  });
}

function setupPage(browser, viewport, storageState) {
  return browser.newContext({ viewport, storageState, deviceScaleFactor: 1 });
}

const messungEhren = () => {
  const root = document.querySelector("[data-ehren-root]");
  if (!root) return { missing: true };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const figuren = [...root.querySelectorAll("[data-ehren-figur]")].map((el) => ({
    id: el.getAttribute("data-ehren-figur"),
    name: el.querySelector(".ehren__gruppe-titel")?.textContent?.trim() ?? "",
    anzahl: Number(el.getAttribute("data-ehren-figur-anzahl") ?? 0),
    text: el.innerText,
    personen: [...el.querySelectorAll("[data-ehren-person]")].map((p) => ({
      id: p.getAttribute("data-ehren-person"),
      text: p.innerText,
      ruhm: [...p.querySelectorAll("[data-ehren-ruhm-art]")].map((r) => ({
        art: r.getAttribute("data-ehren-ruhm-art"),
        titel: r.getAttribute("data-ehren-ruhm-titel"),
        anzahl: Number(r.getAttribute("data-ehren-ruhm-anzahl") ?? 0),
        text: r.innerText,
      })),
    })),
  }));
  const rekorde = [...root.querySelectorAll("[data-ehren-rekord-gruppe]")].map((g) => ({
    metric: g.getAttribute("data-ehren-rekord-gruppe"),
    name: g.querySelector(".ehren__gruppe-titel")?.textContent?.trim() ?? "",
    rows: [...g.querySelectorAll("[data-ehren-rekord-person]")].map((r) => ({
      person: r.getAttribute("data-ehren-rekord-person"),
      text: r.innerText,
    })),
  }));
  let minFont = 999;
  let minFontText = "";
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
  }
  const smallTargets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 44 || t.h < 44);
  return {
    figuren,
    rekorde,
    leer: Boolean(root.querySelector("[data-ehren-ruhm-leer]")) && Boolean(root.querySelector("[data-ehren-rekorde-leer]")),
    text: root.innerText,
    minFont,
    minFontText,
    smallTargets,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
  };
};

const messungTv = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
  ];
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  let minFont = 999;
  let minFontText = "";
  const colors = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    colors.push(cs.color);
  }
  const status = root.querySelector("[data-tvka-status]");
  const statusRect = status ? status.getBoundingClientRect() : null;
  const smallTargets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 56 || t.h < 56);
  return {
    status: status?.textContent ?? null,
    statusColor: status ? getComputedStyle(status).color : null,
    statusClipped: status ? status.scrollWidth > status.clientWidth + 1 : true,
    statusRect: statusRect ? { x: Math.round(statusRect.x), r: Math.round(statusRect.right) } : null,
    minFont,
    minFontText,
    badColors: [...new Set(colors)].filter((c) => !inPalette(parseRGB(c))),
    smallTargets,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  await aufraeumen();
  const browser = await chromium.launch(LAUNCH);
  try {
    // ---------- 1. Leerzustand: Regal und Rekordbuch noch ohne Einträge ----------
    {
      const ctx = await setupPage(browser, { width: 390, height: 844 }, AUTH_STATE);
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/spiele/ehren`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-ehren-root]", { timeout: 30000 });
      const m = await page.evaluate(messungEhren);
      await page.screenshot({ path: path.join(OUT, "ehren-leer-390x844.png"), fullPage: true });
      check(
        "1-wenn-leer-und-regal-offen-dann-noch-leer",
        res?.status() === 200 && !m.missing && m.leer && m.figuren.length === 6 && m.figuren.every((f) => f.anzahl === 0),
        `status=${res?.status()} leer=${m.leer} figuren=${m.figuren.length}`,
      );
      await ctx.close();
    }

    // ---------- 2. Welche Woche zeigt der Sonntagsrückblick? ----------
    let week = null;
    {
      const ctx = await setupPage(browser, { width: 390, height: 844 }, AUTH_STATE);
      const page = await ctx.newPage();
      await page.goto(`${BASE}/wochenrueckblick`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-rueckblick-spiele]", { timeout: 30000 });
      week = await page.evaluate(() => {
        const main = document.querySelector("[data-rueckblick]");
        return {
          von: main?.getAttribute("data-rueckblick-von") ?? "",
          bis: main?.getAttribute("data-rueckblick-bis") ?? "",
          woche: main?.getAttribute("data-rueckblick-woche") ?? "",
        };
      });
      await ctx.close();
    }

    const now = new Date();
    const heute = dayKey(now);
    const nowInWeek = Boolean(week.von) && heute >= week.von && heute <= week.bis;
    const weekEntry = nowInWeek ? null : new Date(`${week.von}T12:00:00+01:00`);
    await seed(now, weekEntry);
    const expectedWeekRef = nowInWeek ? "wa-check:familyparty:1" : "wa-check:activity:1";
    const expectedWeekGame = nowInWeek ? "familieparty" : "activity";
    const expectedWeekWinner = nowInWeek ? "Nico" : "Selina";

    // ---------- 3. TV-Hub Spiele: „Letzte Partie“ ----------
    for (const [breite, hoehe] of [
      [1920, 1080],
      [1280, 720],
    ]) {
      const ctx = await setupPage(browser, { width: breite, height: hoehe }, TV_STATE);
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
      await page.waitForTimeout(600);
      const m = await page.evaluate(messungTv);
      await page.screenshot({ path: path.join(OUT, `tv-spiele-${breite}x${hoehe}.png`) });
      const erwartet = `Letzte Partie: FamilieParty · Nico · ${tagKurz(now)}`;
      check(
        `3-tv-hub-${breite}-letzte-partie`,
        res?.status() === 200 &&
          m.status === erwartet &&
          !m.statusClipped &&
          m.minFont >= 28 &&
          m.smallTargets.length === 0 &&
          m.badColors.length === 0 &&
          !m.hasEmoji &&
          m.docScrollW <= m.innerW &&
          m.docScrollH <= m.innerH,
        `status=${JSON.stringify(m.status)} schrift=${m.minFont}(${m.minFontText}) farben=${m.badColors?.join(",")} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
      );
      await ctx.close();
    }

    // ---------- 4. Sonntagsrückblick: „Gespielt“ ----------
    {
      const ctx = await setupPage(browser, { width: 390, height: 844 }, AUTH_STATE);
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/wochenrueckblick`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-rueckblick-spiele]", { timeout: 30000 });
      const m = await page.evaluate(() => {
        const block = document.querySelector("[data-rueckblick-spiele]");
        const rows = [...document.querySelectorAll("[data-rueckblick-spiel]")].map((el) => ({
          game: el.getAttribute("data-rueckblick-spiel"),
          ref: el.getAttribute("data-rueckblick-spiel-ref"),
          text: el.innerText,
        }));
        const werte = [...document.querySelectorAll(".rueckblick__spiel-wert")].map((el) => parseFloat(getComputedStyle(el).fontSize));
        const link = document.querySelector('a[href="/spiele/ehren"]');
        const linkRect = link ? link.getBoundingClientRect() : null;
        return {
          blockText: block?.innerText ?? "",
          rows,
          minWertFont: werte.length ? Math.min(...werte) : 999,
          linkH: linkRect ? Math.round(linkRect.height) : 0,
          docScrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });
      await page.screenshot({ path: path.join(OUT, "wochenrueckblick-390x844.png"), fullPage: true });
      const own = m.rows.find((r) => r.ref === expectedWeekRef);
      check(
        "4-wenn-gespielt-und-sonntagsrueckblick-dann-gespielt-block",
        res?.status() === 200 &&
          Boolean(own) &&
          own.game === expectedWeekGame &&
          own.text.includes(expectedWeekWinner) &&
          own.text.includes(tagKurz(weekEntry ?? now)) &&
          own.text.includes("Nico") &&
          own.text.includes("Selina") &&
          !m.rows.some((r) => /Gast/.test(r.text)) &&
          !/Gast/.test(m.blockText) &&
          m.minWertFont >= 16 &&
          m.linkH >= 44 &&
          m.docScrollW <= m.innerW,
        `eintraege=${m.rows.map((r) => r.game).join(",")} eigen=${JSON.stringify(own?.text ?? null)} schrift=${m.minWertFont} link=${m.linkH} scroll=${m.docScrollW}/${m.innerW}`,
      );
      await ctx.close();
    }

    // ---------- 5. Ruhmesregal und Rekordbuch am Handy ----------
    {
      const ctx = await setupPage(browser, { width: 390, height: 844 }, AUTH_STATE);
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/spiele/ehren`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-ehren-root]", { timeout: 30000 });
      const m = await page.evaluate(messungEhren);
      await page.screenshot({ path: path.join(OUT, "ehren-390x844.png"), fullPage: true });
      const figuren = m.figuren ?? [];
      const namen = figuren.map((f) => f.name);
      const figur = (id) => figuren.find((f) => f.id === id) ?? { personen: [], text: "" };
      const person = (id, personId) => figur(id).personen.find((p) => p.id === personId);
      const nicoWett = person("wettmeister", "wa-nico");
      const nicoChronik = person("chronistin", "wa-nico");
      const selinaTaler = person("talerhueter", "wa-selina");
      const lukasMond = person("mondwaechter", "wa-lukas");
      const ruhmOk =
        nicoWett?.ruhm.some(
          (r) => r.titel === "Partiesieger" && r.art === "title" && r.anzahl === 3 && r.text.includes(`3× · zuletzt ${tagLang(now)}`),
        ) &&
        nicoChronik?.ruhm.some((r) => r.titel === "Chronistin" && r.anzahl === 5 && r.text.includes("5×")) &&
        selinaTaler?.ruhm.some((r) => r.titel === "Meiste Taler" && r.art === "award" && r.anzahl === 2) &&
        lukasMond?.ruhm.some(
          (r) => r.titel === "Zwei Sicherungen sollen durchbrennen." && r.art === "mission" && r.anzahl === 1 && r.text.includes("Mission · 1×"),
        );
      const rekordNico = m.rekorde.find((g) => g.metric === "familieparty:glockentakt")?.rows.find((r) => r.person === "wa-nico");
      const rekordSelina = m.rekorde.find((g) => g.metric === "activity:brettrunde")?.rows.find((r) => r.person === "wa-selina");
      const rekordOk =
        Boolean(rekordNico?.text.includes("12 Treffer") && rekordNico?.text.includes(tagLang(now))) &&
        Boolean(rekordSelina?.text.includes("7 Punkte") && rekordSelina?.text.includes(tagLang(now)));
      check(
        "5-wenn-ruhm-da-und-regal-offen-dann-sechs-faecher-mit-zähler",
        res?.status() === 200 &&
          !m.leer &&
          JSON.stringify(namen) ===
            JSON.stringify(["Wettmeister", "Kleine Flamme", "Talerhüter", "Mondwächter", "Schlüsselwart", "Chronistin"]) &&
          ruhmOk &&
          rekordOk &&
          !/Gast/.test(m.text) &&
          !/noch \d+ (Tage?|Stunden?|Minuten?)|\d+ (Tage?|Stunden?|Minuten?) übrig|\d{1,2}:\d{2}:\d{2}/i.test(m.text) &&
          m.minFont >= 16 &&
          m.smallTargets.length === 0 &&
          !m.hasEmoji &&
          m.docScrollW <= m.innerW,
        `figuren=${namen.join(",")} ruhm=${ruhmOk} rekord=${rekordOk} schrift=${m.minFont}(${m.minFontText}) ziele=${JSON.stringify(m.smallTargets)} scroll=${m.docScrollW}/${m.innerW}`,
      );
      await ctx.close();
    }
  } finally {
    await browser.close().catch(() => {});
    await aufraeumen().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
  if (!report.ok) process.exit(1);
}

main().catch((error) => {
  console.error("FEHLER", error);
  process.exit(1);
});
