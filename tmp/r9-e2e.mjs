import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3111"; // Dienstag, 22.12.2026
const SUN = "http://127.0.0.1:3112"; // Sonntag, 27.12.2026 (HB_NOW)
const SECRET = "r9-local-secret-0123456789abcdef0123456789";
const OUT = "screenshots/runde-deintag";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const hash = (token) => createHash("sha256").update(`${SECRET}:${token}`).digest("hex");
const prisma = new PrismaClient();
const results = [];
const log = (name, value) => {
  results.push({ name, value });
  console.log(`• ${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
};

// --- Sauberer Ausgangszustand ------------------------------------------------
await prisma.wasteAppointment.deleteMany({});
await prisma.taskCompletion.deleteMany({});
await prisma.houseNotice.deleteMany({});
await prisma.joker.deleteMany({});
await prisma.wasteCycle.deleteMany({});
await prisma.talerEntry.deleteMany({});
await prisma.talerAccount.deleteMany({});
await prisma.mealExpense.deleteMany({});
await prisma.setting.deleteMany({ where: { key: "mealBudgetCents" } });
await prisma.session.deleteMany({});
await prisma.tvRemote.deleteMany({});
await prisma.tvPairCode.deleteMany({});
await prisma.tvRemoteState.deleteMany({});
await prisma.tvScreenReport.deleteMany({});
await prisma.tvStage.deleteMany({});

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const selina = await prisma.person.findFirst({ where: { name: "Selina" } });
const lukas = await prisma.person.findFirst({ where: { name: "Lukas" } });

async function sessionToken(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId,
      role,
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    },
  });
  return token;
}
const tvToken = randomBytes(32).toString("base64url");
await prisma.session.create({
  data: {
    tokenHash: hash(tvToken),
    personId: null,
    role: "TV",
    deviceName: "TV",
    expiresAt: new Date(Date.now() + 180 * 24 * 3600_000),
  },
});
const nicoToken = await sessionToken(nico.id, "ADMIN");
const selinaToken = await sessionToken(selina.id, "ADMIN");
const lukasToken = await sessionToken(lukas.id, "ADMIN");

const browser = await chromium.launch({
  channel: "chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/playlibs/usr/lib/x86_64-linux-gnu:/tmp/playlibs/lib/x86_64-linux-gnu",
    FONTCONFIG_FILE: "/tmp/spfonts/fonts.conf",
    HOME: process.env.HOME ?? "/tmp",
  },
});

const errors = [];
function watch(page, label) {
  page.on("pageerror", (e) => {
    errors.push(`${label} pageerror: ${String(e)}`);
    console.log("!!", label, "pageerror", String(e));
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(`${label} console: ${m.text()}`);
      console.log("!!", label, "console", m.text());
    }
  });
}

async function phoneContext(token, base = BASE) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: "de-DE",
  });
  await ctx.addCookies([
    { name: "hausboard_session", value: token, url: base, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}
async function tvContext(base = BASE) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE" });
  await ctx.addCookies([
    { name: "hausboard_tv", value: tvToken, url: base, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}

async function phoneMetrics(page, rootSel) {
  return page.evaluate((root) => {
    const scope = root ? document.querySelector(root) : document.body;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const leaves = [...scope.querySelectorAll("*")].filter(
      (el) => el.children.length === 0 && el.textContent.trim() && visible(el),
    );
    const fonts = leaves.map((el) => ({
      text: el.textContent.trim().slice(0, 34),
      size: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10,
      cls: typeof el.className === "string" ? el.className : el.tagName,
    }));
    const minFont = fonts.reduce((a, b) => (b.size < a.size ? b : a), fonts[0] ?? { size: 0, text: "" });
    const under = fonts.filter((f) => f.size < 16);
    const targets = [...scope.querySelectorAll("a, button, input, select, summary")].filter(visible);
    const sizes = targets.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent || el.getAttribute("aria-label") || el.getAttribute("name") || "").trim().slice(0, 30),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    const small = sizes.filter((s) => s.h < 44);
    const minTarget = sizes.reduce((a, b) => (b.h < a.h ? b : a), sizes[0] ?? { h: 0, w: 0, text: "" });
    return {
      kleinsterText: minFont,
      textUnter16: under,
      kleinsteTaste: minTarget,
      zieleUnter44: small,
      ziele: sizes.length,
      scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
      scrollX: document.documentElement.scrollWidth > window.innerWidth + 1,
      seitenhoehe: document.documentElement.scrollHeight,
      fensterhoehe: window.innerHeight,
    };
  }, rootSel ?? null);
}

async function tvMetrics(page, rootSel) {
  return page.evaluate((root) => {
    const scope = document.querySelector(root);
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const leaves = [...scope.querySelectorAll("*")].filter(
      (el) => el.children.length === 0 && el.textContent.trim() && visible(el),
    );
    const fonts = leaves.map((el) => ({
      text: el.textContent.trim().slice(0, 34),
      size: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10,
    }));
    const minFont = fonts.reduce((a, b) => (b.size < a.size ? b : a), fonts[0] ?? { size: 0, text: "" });
    const targets = [...scope.querySelectorAll("a, button")].filter(visible);
    const sizes = targets.map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const small = sizes.filter((s) => s.h < 44);
    const over = [...scope.querySelectorAll("*")]
      .filter((el) => visible(el) && el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible")
      .map((el) => `${el.className || el.tagName}:${el.scrollHeight}/${el.clientHeight}`);
    return {
      kleinsterText: minFont,
      textUnter28: fonts.filter((f) => f.size < 28),
      kleinsteTaste: sizes.reduce((a, b) => (b.h < a.h ? b : a), sizes[0] ?? { h: 0, text: "" }),
      zieleUnter44: small,
      scrollX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
      seitenhoehe: document.documentElement.scrollHeight,
      fensterhoehe: window.innerHeight,
      ueberlauf: over,
    };
  }, rootSel);
}

// ============================================================================
// A. Dienstag, 22.12.2026 (Server 3111)
// ============================================================================
log("A. Messdatum", "Dienstag, 22.12.2026");

// A0: /tv/muell im leeren Zustand (vor dem ersten Termin) --------------------
const tvEmptyCtx = await tvContext(BASE);
const tvEmpty = await tvEmptyCtx.newPage();
watch(tvEmpty, "tv-muell-leer");
await tvEmpty.goto(`${BASE}/tv/muell`, { waitUntil: "load" });
await tvEmpty.waitForSelector(".mtv", { timeout: 8000 });
await sleep(1400);
await tvEmpty.screenshot({ path: `${OUT}/00-tv-muell-leer-1920.png` });
log("A0 /tv/muell leer", {
  titel: (await tvEmpty.locator(".mtv__emptytitle").textContent()).trim(),
  hinweis: (await tvEmpty.locator(".mtv__emptyhint").textContent()).trim(),
  masse: await tvMetrics(tvEmpty, ".mtv"),
});
await tvEmptyCtx.close();

// A1: /tag leerer Müllzustand + Aufgaben abhaken -----------------------------
const nicoCtx = await phoneContext(nicoToken);
const tag = await nicoCtx.newPage();
watch(tag, "tag");
await tag.goto(`${BASE}/tag`, { waitUntil: "load" });
await sleep(600);
await tag.screenshot({ path: `${OUT}/01-handy-tag-leer-390.png` });
await tag.screenshot({ path: `${OUT}/01b-handy-tag-leer-full-390.png`, fullPage: true });
const tagEmpty = await phoneMetrics(tag, ".tagpage");
log("A1 /tag (leerer Müll) Maße", tagEmpty);
log("A1 /tag leerer Zustand", {
  name: (await tag.textContent(".tagpage__name")).trim(),
  stats: await tag.locator(".tagpage__stat").allTextContents(),
  offen: await tag.locator(".tagtask").count(),
  hinweis: (await tag.locator(".tagpage__muellhinweis").textContent()).trim(),
  leertext: (await tag.locator(".muellkarte__emptytext").textContent()).trim(),
  knopf: (await tag.locator(".muellkarte__button").textContent()).trim(),
  naechstes: (await tag.locator(".tagpage__nexttask").textContent()).trim(),
});

const beforePoints = (await tag.locator(".tagpage__stat").first().textContent()).trim();
const openCount = await tag.locator("button.tagtask").count();
if (openCount > 0) {
  const firstTitle = (await tag.locator("button.tagtask .tagtask__title").first().textContent()).trim();
  await tag.locator("button.tagtask").first().click();
  await tag.waitForSelector(".tagtask--done", { timeout: 8000 });
  await sleep(600);
  const afterPoints = (await tag.locator(".tagpage__stat").first().textContent()).trim();
  const doneCount = await tag.locator(".tagtask--done").count();
  log("A1 Aufgabe abgehakt", { aufgabe: firstTitle, punkteVorher: beforePoints, punkteNachher: afterPoints, erledigt: doneCount });
  await tag.screenshot({ path: `${OUT}/02-handy-tag-abgehakt-390.png` });
} else {
  log("A1 Aufgabe abgehakt", "heute keine offene Aufgabe für Nico");
}

// A2: Startseite + /haus (Dienstag) -----------------------------------------
const home = await nicoCtx.newPage();
watch(home, "home");
await home.goto(`${BASE}/`, { waitUntil: "load" });
await sleep(500);
log("A2 Startseite Dienstag", {
  tagKachel: (await home.locator(".home__tagtile").first().textContent()).trim(),
  sonntagHinweis: await home.locator(".home__sonntag").count(),
});
await home.screenshot({ path: `${OUT}/03-handy-start-390.png` });

const haus = await nicoCtx.newPage();
watch(haus, "haus");
await haus.goto(`${BASE}/haus`, { waitUntil: "load" });
await sleep(500);
log("A2 /haus Dienstag", {
  tagKachel: (await haus.locator(".haus__tagtile").textContent()).trim(),
  muellKarte: (await haus.locator(".muellkarte__emptytext").textContent().catch(() => "fehlt")).trim(),
});
await haus.screenshot({ path: `${OUT}/04-handy-haus-leer-390.png` });

// A3: Admin-Pflege Müll ------------------------------------------------------
const admin = await nicoCtx.newPage();
watch(admin, "verwalten");
await admin.goto(`${BASE}/verwalten?tab=muell`, { waitUntil: "load" });
await admin.waitForSelector(".vmm", { timeout: 8000 });
await sleep(400);
await admin.screenshot({ path: `${OUT}/05-handy-verwalten-muell-leer-390.png`, fullPage: true });
log("A3 Verwalten leer", {
  tabs: await admin.locator('[role="tab"]').allTextContents(),
  text: (await admin.locator(".vmm__empty").textContent()).trim(),
});

async function addTermin(kind, date) {
  const before = await admin.locator(".vmm__row").count();
  await admin.locator('.vmm__form select[name="kind"]').selectOption(kind);
  await admin.locator('.vmm__form input[name="date"]').fill(date);
  await admin.locator(".vmm__submit").click();
  await admin.waitForFunction((n) => document.querySelectorAll(".vmm__row").length > n, before, { timeout: 8000 });
  await sleep(250);
}
await addTermin("rest", "2026-12-23");
await addTermin("bio", "2026-12-24");
await addTermin("papier", "2026-12-29");
await addTermin("gelb", "2026-12-30");
log("A3 Termine angelegt", await admin.locator(".vmm__row").allTextContents());

// Rhythmus Restmüll: jede Woche ab 23.12.2026.
const cycle = admin.locator(".vmm__cycle").first();
await cycle.locator('select[name="rhythm"]').selectOption("weekly");
await cycle.locator('input[name="startOn"]').fill("2026-12-23");
await cycle.locator(".vmm__save").click();
await admin.waitForSelector(".vmm__cyclecurrent", { timeout: 8000 });
await sleep(500);
log("A3 Rhythmus gesetzt", (await cycle.locator(".vmm__cyclecurrent").textContent()).trim());
await admin.screenshot({ path: `${OUT}/06-handy-verwalten-muell-390.png`, fullPage: true });

// Löschen prüfen: einen Termin anlegen und wieder löschen.
await addTermin("bio", "2027-01-05");
const rowsBeforeDelete = await admin.locator(".vmm__row").count();
await admin.locator(".vmm__row").last().locator("form button").click();
await admin.waitForFunction((n) => document.querySelectorAll(".vmm__row").length < n, rowsBeforeDelete, { timeout: 8000 });
await sleep(300);
log("A3 Löschen", { vorher: rowsBeforeDelete, nachher: await admin.locator(".vmm__row").count() });

// A4: /tag + /haus mit Müllkarte ---------------------------------------------
await tag.goto(`${BASE}/tag`, { waitUntil: "load" });
await sleep(600);
await tag.screenshot({ path: `${OUT}/07-handy-tag-mit-muell-390.png` });
await tag.screenshot({ path: `${OUT}/07b-handy-tag-mit-muell-full-390.png`, fullPage: true });
log("A4 /tag mit Müll Maße", await phoneMetrics(tag, ".tagpage"));
log("A4 /tag Müllkarte", {
  naechster: (await tag.locator(".muellkarte__next").textContent()).trim(),
  danach: await tag.locator(".muellkarte__row").allTextContents(),
  hinweis: (await tag.locator(".tagpage__muellhinweis").textContent()).trim(),
});

await haus.goto(`${BASE}/haus`, { waitUntil: "load" });
await sleep(500);
await haus.screenshot({ path: `${OUT}/08-handy-haus-mit-muell-390.png`, fullPage: true });
log("A4 /haus Müllkarte", {
  naechster: (await haus.locator(".muellkarte__next").textContent()).trim(),
  folgende: await haus.locator(".muellkarte__row").count(),
});


await browser.close();
await prisma.$disconnect();
writeFileSync(`${OUT}/messwerte-teil1.json`, JSON.stringify({ results, errors }, null, 2));
console.log("Teil 1 fertig, Fehler:", errors.length);
