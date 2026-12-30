#!/usr/bin/env node
/**
 * Playwright-Prüfung für die TV-Haushaltsübersicht (/tv) und den einen
 * 4-stelligen Verbinden-Code (/tv/koppeln → /fernbedienung → Fernbedienung).
 *
 * Jede Prüfung steht in der Form „Wenn …, dann …“.
 *
 * Aufruf gegen einen laufenden, geseedeten Server:
 *   BASE=http://127.0.0.1:3000 \
 *   DATABASE_URL=postgresql://… SESSION_SECRET=… \
 *   node scripts/tv-haushalt-check.mjs
 *
 * Legt Testdaten (Müll, Einkauf, Wochenpack, überfällige Aufgabe) in der
 * Datenbank an und stellt den vorherigen Stand danach wieder her.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const OUT = process.env.OUT ?? path.join(process.cwd(), "screenshots", "tv-haushalt-check");
fs.mkdirSync(OUT, { recursive: true });

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // Ohne Datei gelten die gesetzten Umgebungsvariablen.
  }
}

const prisma = new PrismaClient();
const SECRET = process.env.SESSION_SECRET ?? "";
const hashToken = (token) => createHash("sha256").update(`${SECRET}:${token}`).digest("hex");

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = "2026-12-28";
const WEEK = "2026-W53";
const SHOP_IDS = Array.from({ length: 9 }, (_, i) => `tvh-qa-shop-${i + 1}`);
const RECIPE_IDS = Array.from({ length: 7 }, (_, i) => `tvh-qa-recipe-${i}`);
const WASTE_KINDS = ["rest", "bio", "papier", "gelb"];

// --- Testdaten vorbereiten und vorherigen Stand merken ----------------------
const before = {
  cycles: await prisma.wasteCycle.findMany({ where: { kind: { in: WASTE_KINDS } } }),
  confirmations: await prisma.wasteConfirmation.findMany({
    where: { kind: { in: WASTE_KINDS }, date: { in: ["2026-12-29", "2026-12-30", "2026-12-31"] } },
  }),
  setting: await prisma.setting.findUnique({ where: { key: "tv.guestControl" } }),
  remoteIds: new Set((await prisma.tvRemote.findMany({ select: { id: true } })).map((row) => row.id)),
  sessionIds: new Set((await prisma.session.findMany({ select: { id: true } })).map((row) => row.id)),
};
let tvSessionId = null;

async function setupFixtures() {
  const selina = await prisma.person.findFirst({ where: { name: "Selina" } });
  if (!selina) throw new Error("Seed fehlt (Selina).");
  const cycles = [
    { kind: "rest", rhythm: "weekly", startOn: "2026-12-22" },
    { kind: "bio", rhythm: "every_2_weeks", startOn: "2026-12-30" },
    { kind: "papier", rhythm: "every_4_weeks", startOn: "2027-01-06" },
    { kind: "gelb", rhythm: "every_2_weeks", startOn: "2026-12-31" },
  ];
  for (const row of cycles) {
    await prisma.wasteCycle.upsert({ where: { kind: row.kind }, update: row, create: row });
  }
  await prisma.wasteConfirmation.upsert({
    where: { kind_date: { kind: "rest", date: "2026-12-29" } },
    update: { claimedByPersonId: selina.id, claimedAt: new Date() },
    create: { kind: "rest", date: "2026-12-29", claimedByPersonId: selina.id, claimedAt: new Date() },
  });

  const shop = [
    ["Milch", "2 l", "Milchprodukte", false],
    ["Brot", "1 Laib", "Vorrat", false],
    ["Tomaten", "500 g", "Gemüse", false],
    ["Spülmittel", "1 Flasche", "Haushalt", false],
    ["Kaffee", "500 g", "Vorrat", true],
    ["Äpfel", "1 kg", "Obst", false],
    ["Nudeln", "500 g", "Vorrat", false],
    ["Olivenöl", "1 Flasche", "Vorrat", false],
    ["Butter", "250 g", "Milchprodukte", false],
  ];
  for (let i = 0; i < SHOP_IDS.length; i += 1) {
    const [name, quantity, category, priority] = shop[i];
    await prisma.shoppingItem.upsert({
      where: { id: SHOP_IDS[i] },
      update: { name, quantity, category, priority, done: false, deletedAt: null },
      create: { id: SHOP_IDS[i], name, quantity, category, priority, done: false },
    });
  }

  const recipes = [
    "Kartoffelsuppe mit Würstchen",
    "Gemüselasagne",
    "Hähnchen mit Reis und Brokkoli",
    "Pfannkuchen mit Apfelmus",
    "Tomatensuppe mit Crème fraîche",
    "Linseneintopf",
    "Rührei mit Bauernbrot",
  ];
  for (let i = 0; i < RECIPE_IDS.length; i += 1) {
    await prisma.recipe.upsert({
      where: { id: RECIPE_IDS[i] },
      update: { name: recipes[i] },
      create: { id: RECIPE_IDS[i], name: recipes[i], box: 0, group: "QA", timeMinutes: 30 },
    });
  }
  const pack = await prisma.weekPack.upsert({
    where: { weekKey_boxId: { weekKey: WEEK, boxId: "alltag" } },
    update: { active: true, revealedCount: 5, startsOn: DAY },
    create: { weekKey: WEEK, boxId: "alltag", active: true, revealedCount: 5, startsOn: DAY },
  });
  await prisma.weekPackCard.deleteMany({ where: { packId: pack.id } });
  for (let i = 0; i < 7; i += 1) {
    await prisma.weekPackCard.create({
      data: { packId: pack.id, recipeId: RECIPE_IDS[i], drawIndex: i, dayIndex: i, sortOrder: i },
    });
  }

  // Zwei Wochenaufgaben sind seit drei Wochen offen → überfällig bei Selina.
  for (const taskId of ["w-bad-ug", "w-garten"]) {
    await prisma.taskCompletion.upsert({
      where: { taskId_occurrenceKey: { taskId, occurrenceKey: "2026-W50" } },
      update: { completedOn: "2026-12-07", weekKey: "2026-W50", status: "CONFIRMED" },
      create: {
        taskId,
        occurrenceKey: "2026-W50",
        personId: selina.id,
        completedOn: "2026-12-07",
        weekKey: "2026-W50",
        points: 3,
        status: "CONFIRMED",
      },
    });
  }

  // Gäste-Fernbedienung für den Handy-Test erlauben.
  await prisma.setting.upsert({
    where: { key: "tv.guestControl" },
    update: { value: "1" },
    create: { key: "tv.guestControl", value: "1" },
  });

  // TV-Gerätesitzung für /tv/koppeln.
  const tvToken = randomBytes(32).toString("base64url");
  const session = await prisma.session.create({
    data: {
      tokenHash: hashToken(tvToken),
      personId: null,
      role: "TV",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      deviceName: "TVH QA TV",
    },
  });
  tvSessionId = session.id;
  return tvToken;
}

async function cleanupFixtures() {
  await prisma.shoppingItem.deleteMany({ where: { id: { in: SHOP_IDS } } }).catch(() => undefined);
  const pack = await prisma.weekPack.findUnique({
    where: { weekKey_boxId: { weekKey: WEEK, boxId: "alltag" } },
  });
  if (pack) await prisma.weekPack.delete({ where: { id: pack.id } }).catch(() => undefined);
  await prisma.recipe.deleteMany({ where: { id: { in: RECIPE_IDS } } }).catch(() => undefined);
  await prisma.taskCompletion
    .deleteMany({ where: { taskId: { in: ["w-bad-ug", "w-garten"] }, occurrenceKey: "2026-W50" } })
    .catch(() => undefined);
  await prisma.wasteCycle.deleteMany({ where: { kind: { in: WASTE_KINDS } } }).catch(() => undefined);
  for (const row of before.cycles) {
    await prisma.wasteCycle.create({ data: { kind: row.kind, rhythm: row.rhythm, startOn: row.startOn } }).catch(() => undefined);
  }
  await prisma.wasteConfirmation
    .deleteMany({ where: { kind: { in: WASTE_KINDS }, date: { in: ["2026-12-29", "2026-12-30", "2026-12-31"] } } })
    .catch(() => undefined);
  for (const row of before.confirmations) {
    const { id, ...rest } = row;
    await prisma.wasteConfirmation.create({ data: rest }).catch(() => undefined);
  }
  if (before.setting) {
    await prisma.setting
      .update({ where: { key: "tv.guestControl" }, data: { value: before.setting.value } })
      .catch(() => undefined);
  } else {
    await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } }).catch(() => undefined);
  }
  const sessionIds = (await prisma.session.findMany({ select: { id: true } })).map((row) => row.id);
  const newSessions = sessionIds.filter((id) => !before.sessionIds.has(id));
  if (newSessions.length > 0) {
    await prisma.session.deleteMany({ where: { id: { in: newSessions } } }).catch(() => undefined);
  }
  const remoteIds = (await prisma.tvRemote.findMany({ select: { id: true } })).map((row) => row.id);
  const newRemotes = remoteIds.filter((id) => !before.remoteIds.has(id));
  if (newRemotes.length > 0) {
    await prisma.tvRemote.deleteMany({ where: { id: { in: newRemotes } } }).catch(() => undefined);
  }
}

// --- Messungen im Browser ---------------------------------------------------
const auditInPage = () => {
  const root = document.querySelector("[data-tvh-root]");
  if (!root) return { missing: true };
  const parseColor = (raw) => {
    const m = String(raw).match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 0];
    const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
  };
  const visible = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const lum = ([r, g, b]) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const blend = (fg, bg) => [
    fg[0] * fg[3] + bg[0] * (1 - fg[3]),
    fg[1] * fg[3] + bg[1] * (1 - fg[3]),
    fg[2] * fg[3] + bg[2] * (1 - fg[3]),
    1,
  ];
  const rootBg = [11, 13, 16, 1];
  const bgFor = (el) => {
    const layers = [];
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const c = parseColor(cs.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 0.999) break;
      cur = cur.parentElement;
    }
    let bg = rootBg.slice();
    for (let i = layers.length - 1; i >= 0; i -= 1) bg = blend(layers[i], bg);
    return bg;
  };
  const blueish = (c) => c[3] > 0.05 && c[2] > c[0] + 24 && c[2] > c[1] + 24;

  const all = [...root.querySelectorAll("*")];
  const visibleEls = all.filter(visible);

  const textEls = visibleEls.filter((el) =>
    [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()),
  );
  const small = [];
  const lowContrast = [];
  for (const el of textEls) {
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    const text = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(" ")
      .slice(0, 40);
    if (size < 28) small.push({ text, size });
    const fg = parseColor(cs.color);
    const bg = bgFor(el);
    const fgOnBg = blend(fg, bg);
    const ratio = contrast(fgOnBg, bg);
    if (ratio < 4.5) lowContrast.push({ text, ratio: Number(ratio.toFixed(2)), color: cs.color, bg: bg.map((v) => Math.round(v)) });
  }

  const blue = [];
  for (const el of visibleEls) {
    const cs = getComputedStyle(el);
    for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor", "outlineColor"]) {
      const c = parseColor(cs[prop]);
      if (blueish(c)) blue.push({ cls: String(el.className).slice(0, 40), prop, color: cs[prop] });
    }
  }

  const targets = visibleEls
    .filter((el) => el.tagName === "A" || el.tagName === "BUTTON")
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || "").trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
    });
  const smallTargets = targets.filter((t) => t.w < 56 || t.h < 56);

  const interactiveRects = visibleEls
    .filter((el) => el.tagName === "A" || el.tagName === "BUTTON")
    .map((el) => ({ el, r: el.getBoundingClientRect() }));
  const interactiveOverlaps = [];
  for (let i = 0; i < interactiveRects.length; i += 1) {
    for (let j = i + 1; j < interactiveRects.length; j += 1) {
      const a = interactiveRects[i];
      const b = interactiveRects[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) {
        interactiveOverlaps.push({ a: a.el.textContent.trim().slice(0, 16), b: b.el.textContent.trim().slice(0, 16) });
      }
    }
  }

  // Text-Rechtecke: überlappt sichtbarer Text einander? (Elementboxen, damit
  // absichtlich gekürzte Zeilen nicht mit verstecktem Text zählen.)
  const textRects = textEls.map((el) => ({
    text: (el.textContent || "").trim().slice(0, 24),
    r: el.getBoundingClientRect(),
  }));
  const textOverlaps = [];
  for (let i = 0; i < textRects.length; i += 1) {
    for (let j = i + 1; j < textRects.length; j += 1) {
      const a = textRects[i];
      const b = textRects[j];
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) textOverlaps.push({ a: a.text, b: b.text });
    }
  }

  const containers = [...root.querySelectorAll(
    ".tvh__stage, .tvh__board, .tvh__person, .tvh__panel, .tvh__waste, .tvh__food, .tvh__games, .tvh__karten, .tvh__row",
  )];
  const clipped = containers
    .filter(visible)
    .filter((el) => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)
    .map((el) => ({ cls: String(el.className), sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth }));

  const visibleNavs = [...document.querySelectorAll("nav")].filter(visible);
  const navOk =
    visibleNavs.length === 1 &&
    visibleNavs[0].hasAttribute("data-tvh-nav");

  const scroll = {
    docSw: document.documentElement.scrollWidth,
    docSh: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    rootSw: root.scrollWidth,
    rootSh: root.scrollHeight,
    rootCh: root.clientHeight,
  };

  // Fokus: jedes sichtbare Ziel bekommt den Messingrahmen, nie Blau.
  const focusProblems = [];
  for (const el of visibleEls.filter((entry) => entry.tagName === "A" || entry.tagName === "BUTTON")) {
    el.focus({ preventScroll: true });
    const cs = getComputedStyle(el);
    if (document.activeElement !== el) {
      focusProblems.push({ text: el.textContent.trim().slice(0, 20), reason: "nicht fokussierbar" });
      continue;
    }
    const oc = parseColor(cs.outlineColor);
    const brass = Math.abs(oc[0] - 201) <= 2 && Math.abs(oc[1] - 162) <= 2 && Math.abs(oc[2] - 39) <= 2;
    if (cs.outlineStyle === "none" || !brass) {
      focusProblems.push({ text: el.textContent.trim().slice(0, 20), outline: cs.outline, color: cs.outlineColor });
    }
  }
  document.activeElement?.blur?.();

  return {
    view: root.dataset.tvhView,
    title: document.querySelector("[data-tvh-title]")?.textContent?.trim(),
    small,
    lowContrast,
    blue,
    smallTargets,
    targetsCount: targets.length,
    interactiveOverlaps,
    textOverlaps,
    clipped,
    navOk,
    navCount: visibleNavs.length,
    scroll,
    focusProblems,
  };
};

function auditOk(audit) {
  if (audit.missing) return { ok: false, detail: "Wurzel fehlt" };
  const problems = [];
  if (audit.small.length) problems.push(`Text < 28px: ${JSON.stringify(audit.small.slice(0, 3))}`);
  if (audit.lowContrast.length) problems.push(`Kontrast < 4,5: ${JSON.stringify(audit.lowContrast.slice(0, 3))}`);
  if (audit.blue.length) problems.push(`Blau: ${JSON.stringify(audit.blue.slice(0, 2))}`);
  if (audit.smallTargets.length) problems.push(`Ziel < 56px: ${JSON.stringify(audit.smallTargets.slice(0, 3))}`);
  if (audit.interactiveOverlaps.length) problems.push(`Ziele überlappen: ${JSON.stringify(audit.interactiveOverlaps.slice(0, 2))}`);
  if (audit.textOverlaps.length) problems.push(`Text überlappt: ${JSON.stringify(audit.textOverlaps.slice(0, 3))}`);
  if (audit.clipped.length) problems.push(`Abgeschnitten: ${JSON.stringify(audit.clipped.slice(0, 3))}`);
  if (!audit.navOk) problems.push(`Navigation: ${audit.navCount} sichtbar`);
  if (
    audit.scroll.docSw > audit.scroll.innerW + 1 ||
    audit.scroll.docSh > audit.scroll.innerH + 1 ||
    audit.scroll.rootSw > audit.scroll.innerW + 1 ||
    audit.scroll.rootSh > audit.scroll.rootCh + 1
  ) {
    problems.push(`Scrollen: ${JSON.stringify(audit.scroll)}`);
  }
  if (audit.focusProblems.length) problems.push(`Fokus: ${JSON.stringify(audit.focusProblems.slice(0, 2))}`);
  return { ok: problems.length === 0, detail: problems.join(" | ") };
}

let browser;
let tvToken = null;
try {
  tvToken = await setupFixtures();
  browser = await chromium.launch(LAUNCH);

  // =========================================================================
  // 1. /tv ohne Anmeldung: Heute mit allen drei Personen, Aufgaben, Überfällig
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvh-root]");
    await sleep(500);

    check(
      "Wenn /tv ohne Anmeldung geöffnet wird, dann zeigt der TV direkt die Haushalts-Übersicht „Heute“ mit Nico, Selina und Lukas.",
      (await page.getAttribute("[data-tvh-root]", "data-tvh-view")) === "heute" &&
        (await page.textContent("[data-tvh-title]"))?.trim() === "Heute" &&
        (await page.locator("[data-tvh-person]").evaluateAll((els) => els.map((el) => el.dataset.tvhName))).join(",") ===
          "Nico,Selina,Lukas,Gemeinsam",
      await page.locator("[data-tvh-person]").evaluateAll((els) => els.map((el) => el.dataset.tvhName)),
    );

    const pairElements = await page.locator("[data-tv-pair-code], .tvpair, input").count();
    const bodyText = await page.locator("[data-tvh-root]").innerText();
    check(
      "Wenn /tv der Einstieg ist, dann steht dort kein Kopplungscode, kein QR und keine Fernbedienungs-Seite dazwischen.",
      pairElements === 0 && !/Code am Handy|Koppeln|Verbinden/i.test(bodyText.replace(/Lobby öffnen/g, "")),
      `pairElements=${pairElements}`,
    );

    const heute = await page.evaluate(() => {
      const persons = [...document.querySelectorAll("[data-tvh-person]")].map((el) => ({
        name: el.dataset.tvhName,
        tasks: [...el.querySelectorAll("[data-tvh-task]")].map((task) => ({
          text: task.textContent.trim(),
          overdue: task.dataset.overdue === "true",
          label: task.getAttribute("aria-label"),
          bg: getComputedStyle(task).backgroundColor,
          border: getComputedStyle(task).borderLeftColor,
        })),
        more: el.querySelector("[data-tvh-more]")?.textContent?.trim() ?? null,
        meta: el.querySelector(".tvh__personmeta")?.textContent?.trim() ?? "",
      }));
      return persons;
    });
    const byName = Object.fromEntries(heute.map((p) => [p.name, p]));
    check(
      "Wenn eine Person offene Aufgaben hat, dann stehen sie unter ihrem Namen; bei mehr als sechs zeigt sie höchstens sechs und „und N weitere“.",
      ["Nico", "Selina", "Lukas", "Gemeinsam"].every((name) => byName[name] && byName[name].tasks.length > 0) &&
        heute.every((p) => p.tasks.length <= 6 && (p.more === null || /^und \d+ weitere$/.test(p.more))) &&
        byName["Selina"]?.tasks.length === 6 &&
        byName["Selina"]?.more === "und 10 weitere",
      `Selina: ${byName["Selina"]?.tasks.length} + ${byName["Selina"]?.more}; Nico: ${byName.Nico?.tasks.length} + ${byName.Nico?.more}`,
    );
    check(
      "Wenn eine Aufgabe überfällig ist, dann ist sie mit Messingbalken, „!“ und Text „überfällig“ deutlich markiert.",
      byName["Selina"]?.tasks.some(
        (t) => t.overdue && t.label?.includes("überfällig") && t.bg !== "rgba(0, 0, 0, 0)" && t.border === "rgb(201, 162, 39)",
      ) && /überfällig/.test(byName["Selina"]?.meta ?? ""),
      `überfällig bei Selina: ${byName["Selina"]?.tasks.filter((t) => t.overdue).length}`,
    );
    await page.screenshot({ path: path.join(OUT, "1280x720-heute.png") });
    await context.close();
  }

  // =========================================================================
  // 2. Alle sechs Ansichten: Lesbarkeit, Ziele, Kontrast, kein Scrollen/Überlappung
  // =========================================================================
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvh-root]");
    await sleep(400);
    const views = [
      ["heute", "Heute"],
      ["woche", "Woche & Alltag"],
      ["muell", "Müll"],
      ["kueche", "Küche & Essen"],
      ["spiele", "Spiele"],
      ["karten", "Karten"],
    ];
    const problems = [];
    for (const [id, title] of views) {
      await page.click(`[data-tvh-navid="${id}"]`);
      await sleep(350);
      const audit = await page.evaluate(auditInPage);
      const result = auditOk(audit);
      if (audit.title !== title || audit.view !== id) {
        result.ok = false;
        result.detail += ` | Titel ${audit.title}/${id}`;
      }
      if (!result.ok) problems.push(`${id}: ${result.detail}`);
      await page.screenshot({ path: path.join(OUT, `${w}x${h}-${id}.png`) });
    }
    check(
      `Wenn alle sechs Ansichten bei ${w}×${h} durchgeblättert werden, dann sind Text ≥ 28 px, Ziele ≥ 56 px, Kontrast ≥ 4,5:1, keine Überlappung, kein Scrollen, eine Navigation und Messing-Fokus statt Blau.`,
      problems.length === 0,
      problems.slice(0, 2).join(" || "),
    );

    // Inhaltliche Stichproben der Ansichten.
    await page.click('[data-tvh-navid="muell"]');
    await sleep(250);
    const muellText = await page.locator("[data-tvh-stage]").innerText();
    check(
      `Wenn die Müll-Ansicht bei ${w}×${h} erscheint, dann nennt sie die nächste Abholung und wer sie rausbringt („Selina bringt sie raus“).`,
      /Nächste Abholung/.test(muellText) && /Morgen rausstellen/.test(muellText) && /Restmüll/.test(muellText) && /Selina bringt sie raus/.test(muellText),
      muellText.replace(/\s+/g, " ").slice(0, 120),
    );

    await page.click('[data-tvh-navid="kueche"]');
    await sleep(250);
    const kuecheText = await page.locator("[data-tvh-stage]").innerText();
    check(
      `Wenn die Küche/Essen-Ansicht bei ${w}×${h} erscheint, dann zeigt sie Essensplan (KW 53) und offene Einkäufe.`,
      /Essensplan · KW 53/.test(kuecheText) && /Kartoffelsuppe/.test(kuecheText) && /Noch verdeckt/.test(kuecheText) && /Einkauf/.test(kuecheText) && /Äpfel/.test(kuecheText) && /und 3 weitere/.test(kuecheText),
      kuecheText.replace(/\s+/g, " ").slice(0, 140),
    );

    await page.click('[data-tvh-navid="spiele"]');
    await sleep(250);
    const spieleCards = await page.locator("[data-tvh-game]").evaluateAll((els) => els.map((el) => el.dataset.tvhGame));
    check(
      `Wenn die Spiele-Ansicht bei ${w}×${h} erscheint, dann stehen die vier Spiele als Karten bereit.`,
      spieleCards.join(",") === "familieparty,activity,kistenstaffel,rueckblick",
      spieleCards.join(","),
    );

    await page.click('[data-tvh-navid="karten"]');
    await sleep(250);
    const kartenCards = await page.locator("[data-tvh-card]").evaluateAll((els) => els.map((el) => el.dataset.tvhCard));
    const lobbyVisible = await page.locator(".tvh__cta").isVisible();
    check(
      `Wenn die Kartenreihe bei ${w}×${h} erscheint, dann zeigt sie die fünf Bereiche und „Lobby öffnen“.`,
      kartenCards.length === 5 && lobbyVisible,
      kartenCards.join(","),
    );
    await context.close();
  }

  // =========================================================================
  // 3. Automatischer Wechsel alle 45 s, Tasten setzen den Timer zurück
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.clock.install({ time: new Date("2026-12-28T10:00:00Z") });
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvh-root]");
    await sleep(200);
    const view = () => page.getAttribute("[data-tvh-root]", "data-tvh-view");

    const start = await view();
    await page.clock.fastForward(44_000);
    await sleep(120);
    const at89 = await view();
    await page.clock.fastForward(2_000);
    await sleep(180);
    const at91 = await view();
    check(
      "Wenn 45 Sekunden ohne Eingabe vergehen, dann wechselt /tv von „Heute“ auf „Woche & Alltag“ (nach 44 s noch nicht).",
      start === "heute" && at89 === "heute" && at91 === "woche",
      `${start} → 44s:${at89} → 46s:${at91}`,
    );

    // Sechs Schritte: nach Spiele zurück zu den Karten, dann wieder Heute.
    const sequence = [at91];
    for (let i = 0; i < 4; i += 1) {
      await page.clock.fastForward(45_000);
      await sleep(180);
      sequence.push(await view());
    }
    const hint = (await page.textContent("[data-tvh-hint]"))?.trim();
    check(
      "Wenn der Wechsel weiterläuft, dann geht es Müll → Küche → Spiele → Karten → zurück zu Heute.",
      sequence.join(">") === "woche>muell>kueche>spiele>karten" && hint === "Wechselt alle 45 Sekunden",
      `${sequence.join(">")} · Hinweis: ${hint}`,
    );

    // Pfeiltaste setzt den Timer zurück.
    await page.keyboard.press("ArrowRight");
    await sleep(150);
    const afterKey = await view();
    await page.clock.fastForward(30_000);
    await sleep(150);
    const after60 = await view();
    await page.clock.fastForward(16_000);
    await sleep(180);
    const after91 = await view();
    check(
      "Wenn eine Pfeiltaste gedrückt wird, dann wechselt die Ansicht manuell und der 45-Sekunden-Timer beginnt neu (nach 30 s noch kein Auto-Wechsel).",
      (afterKey === "muell" || afterKey === "woche" || afterKey === "kueche" || afterKey === "spiele" || afterKey === "karten" || afterKey === "heute") &&
        after60 === afterKey &&
        after91 !== afterKey,
      `Taste: ${afterKey}; +30 s: ${after60}; +46 s: ${after91}`,
    );

    // OK setzt den Timer ebenfalls zurück und bleibt auf /tv.
    const beforeOk = await view();
    await page.clock.fastForward(30_000);
    await page.keyboard.press("Enter");
    await sleep(150);
    const afterOk = await view();
    await page.clock.fastForward(30_000);
    await sleep(150);
    const ok60 = await view();
    check(
      "Wenn OK (Enter) gedrückt wird, dann blättert /tv eine Ansicht weiter, bleibt auf /tv und der 45-Sekunden-Timer beginnt neu.",
      page.url().endsWith("/tv") && afterOk !== beforeOk && ok60 === afterOk,
      `${beforeOk} → OK:${afterOk} → +30 s:${ok60} · ${page.url()}`,
    );
    await context.close();
  }

  // =========================================================================
  // 4. prefers-reduced-motion: kein Auto-Wechsel, „nur per Taste“
  // =========================================================================
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.clock.install({ time: new Date("2026-12-28T10:00:00Z") });
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvh-root]");
    await sleep(250);
    const hint = (await page.textContent("[data-tvh-hint]"))?.trim();
    const start = await page.getAttribute("[data-tvh-root]", "data-tvh-view");
    await page.clock.fastForward(180_000);
    await sleep(200);
    const still = await page.getAttribute("[data-tvh-root]", "data-tvh-view");
    await page.keyboard.press("ArrowRight");
    await sleep(150);
    const manual = await page.getAttribute("[data-tvh-root]", "data-tvh-view");
    check(
      "Wenn reduzierte Bewegung eingestellt ist, dann wechselt /tv nicht von selbst, der Hinweis sagt „Wechsel nur per Taste“ und Pfeiltasten blättern weiter.",
      hint === "Wechsel nur per Taste" && start === "heute" && still === "heute" && manual === "woche",
      `Hinweis: ${hint}; nach 180 s: ${still}; nach Taste: ${manual}`,
    );
    await context.close();
  }

  // =========================================================================
  // 5. Koppeln: TV zeigt 4 Ziffern, Handy gibt sie ein, Fernbedienung öffnet
  // =========================================================================
  {
    const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await tvContext.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE }]);
    const tvPage = await tvContext.newPage();
    await tvPage.goto(`${BASE}/tv/koppeln`, { waitUntil: "domcontentloaded" });
    await tvPage.waitForSelector("[data-tv-pair-code]", { timeout: 10_000 });
    const code = (await tvPage.textContent("[data-tv-pair-code]"))?.trim() ?? "";
    await tvPage.screenshot({ path: path.join(OUT, "tv-koppeln.png") });
    check(
      "Wenn der TV /tv/koppeln öffnet, dann zeigt er einen 4-stelligen Code aus dem Verbinden-System.",
      /^\d{4}$/.test(code),
      `Code: ${code} (${code.length} Ziffern)`,
    );

    // Alte /koppeln-Adresse leitet auf /fernbedienung um.
    const altContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const altPage = await altContext.newPage();
    await altPage.goto(`${BASE}/koppeln`, { waitUntil: "domcontentloaded" });
    await altPage.waitForURL((url) => url.pathname === "/fernbedienung", { timeout: 8000 }).catch(() => undefined);
    check(
      "Wenn das Handy die alte Adresse /koppeln öffnet, dann landet es auf /fernbedienung mit dem 4-stelligen Codefeld.",
      new URL(altPage.url()).pathname === "/fernbedienung" && (await altPage.locator(".koppel__input").getAttribute("maxlength")) === "4",
      altPage.url(),
    );
    await altContext.close();

    const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const phone = await phoneContext.newPage();
    await phone.goto(`${BASE}/fernbedienung`, { waitUntil: "domcontentloaded" });
    await phone.waitForSelector(".koppel__input");
    const hint = (await phone.textContent(".koppel__who"))?.trim();
    const aria0 = await phone.getAttribute(".koppel__input", "aria-label");
    const maxLength = await phone.getAttribute(".koppel__input", "maxlength");
    const bodyPhone = await phone.locator("body").innerText();
    check(
      "Wenn das Handy /fernbedienung öffnet, dann passen Hinweistext, aria-label und maxLength zur echten Länge 4 – keine 5-Ziffern-Anzeige.",
      hint === "Gib den 4-stelligen Code vom TV ein." &&
        aria0 === "Code am TV, 0 von 4 Ziffern" &&
        maxLength === "4" &&
        !/5-stellig|fünf Ziffern|5 Ziffern|5 von 5/i.test(bodyPhone),
      `Hinweis: ${hint} · aria: ${aria0} · maxLength: ${maxLength}`,
    );

    // Zu kurzer Code: Meldung passt zur Länge 4.
    await phone.type(".koppel__input", "123");
    const aria3 = await phone.getAttribute(".koppel__input", "aria-label");
    await phone.click(".koppel__go");
    await sleep(300);
    const shortError = (await phone.textContent(".koppel__error").catch(() => ""))?.trim();
    check(
      "Wenn das Handy nur 3 Ziffern eintippt, dann meldet /fernbedienung „Der Code hat vier Ziffern. Tippe alle ein.“ und aria-label zählt 3 von 4.",
      shortError === "Der Code hat vier Ziffern. Tippe alle ein." &&
        aria3 === "Code am TV, 3 von 4 Ziffern" &&
        !/fünf|5 Ziffern/i.test(shortError),
      `Fehler: ${shortError} · aria: ${aria3}`,
    );

    // Falscher 4-stelliger Code.
    const wrong = code === "0000" ? "1111" : "0000";
    await phone.fill(".koppel__input", wrong);
    await sleep(700);
    const wrongError = (await phone.textContent(".koppel__error").catch(() => ""))?.trim();
    check(
      "Wenn das Handy einen falschen 4-stelligen Code eingibt, dann meldet /fernbedienung „Der Code passt nicht. Prüfe den Code am TV.“ (ohne 5-Ziffern-Widerspruch).",
      wrongError === "Der Code passt nicht. Prüfe den Code am TV." &&
        new URL(phone.url()).pathname === "/fernbedienung" &&
        !/5-stellig|fünf Ziffern|5 Ziffern/i.test(wrongError),
      `Fehler: ${wrongError} · ${phone.url()}`,
    );

    // Richtiger Code vom TV öffnet die Fernbedienung.
    await phone.fill(".koppel__input", "");
    await phone.type(".koppel__input", code);
    await phone.waitForURL((url) => url.pathname === "/fernbedienung/steuern", { timeout: 10_000 }).catch(() => undefined);
    await sleep(700);
    const steuernOk =
      new URL(phone.url()).pathname === "/fernbedienung/steuern" &&
      (await phone.locator("[data-tvrc]").count()) > 0;
    await phone.screenshot({ path: path.join(OUT, "handy-fernbedienung.png") });
    check(
      "Wenn das Handy den am TV angezeigten 4-stelligen Code eingibt, dann öffnet sich /fernbedienung/steuern mit der Fernbedienung.",
      steuernOk,
      phone.url(),
    );

    // TV zeigt /tv; ein Wisch vom Handy (Karten-Fokus) wechselt die Ansicht.
    await tvPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await tvPage.waitForSelector("[data-tvh-root]");
    await sleep(1300);
    const remotePoll = await phoneContext.request.get(`${BASE}/api/tv/remote`);
    const remotePollData = await remotePoll.json().catch(() => null);
    check(
      "Wenn der TV /tv zeigt, dann ist er für die Fernbedienung online und die Fernbedienung ist gekoppelt.",
      remotePoll.ok() && remotePollData?.paired === true && remotePollData?.preview?.online === true,
      `status=${remotePoll.status()} paired=${remotePollData?.paired} online=${remotePollData?.preview?.online}`,
    );
    // Zuerst den Fokus auf „Heute“ setzen, damit der Wisch danach sicher
    // von „Heute“ nach „Alltag“ wechselt (unabhängig vom vorherigen Zustand).
    await phoneContext.request.post(`${BASE}/api/tv/remote`, {
      data: { command: { kind: "card", card: "heute" } },
    });
    await sleep(700);
    await phoneContext.request.post(`${BASE}/api/tv/remote`, {
      data: { command: { kind: "card", card: "alltag" } },
    });
    await tvPage
      .waitForFunction(() => document.querySelector("[data-tvh-root]")?.dataset.tvhView === "woche", null, { timeout: 5000 })
      .catch(() => undefined);
    await sleep(300);
    const remoteView = await tvPage.getAttribute("[data-tvh-root]", "data-tvh-view");
    check(
      "Wenn das Handy am TV wischt (Karten-Fokus „Alltag“), dann wechselt /tv auf „Woche & Alltag“.",
      remoteView === "woche",
      `Ansicht nach Wisch: ${remoteView}`,
    );

    await phoneContext.request.post(`${BASE}/api/tv/remote`, {
      data: { command: { kind: "card", card: "kueche" } },
    });
    await tvPage
      .waitForFunction(() => document.querySelector("[data-tvh-root]")?.dataset.tvhView === "kueche", null, { timeout: 5000 })
      .catch(() => undefined);
    await sleep(300);
    const remoteView2 = await tvPage.getAttribute("[data-tvh-root]", "data-tvh-view");
    check(
      "Wenn das Handy weiterwischt („Küche“), dann wechselt /tv auf „Küche & Essen“.",
      remoteView2 === "kueche",
      `Ansicht nach zweitem Wisch: ${remoteView2}`,
    );

    await phoneContext.close();
    await tvContext.close();
  }
} finally {
  if (browser) await browser.close().catch(() => undefined);
  await cleanupFixtures().catch((error) => console.error("Aufräumen fehlgeschlagen:", error.message));
  await prisma.$disconnect().catch(() => undefined);
}

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  total: results.length,
  failed,
  ok: failed === 0,
  results,
};
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(`\n${failed === 0 ? "ALLE PRÜFUNGEN BESTANDEN" : `${failed} PRÜFUNG(EN) FEHLGESCHLAGEN`} · ${results.length - failed}/${results.length}`);
process.exit(failed === 0 ? 0 : 1);
