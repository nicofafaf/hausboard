import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3026";
const MODE = process.env.MODE ?? "after"; // before | after
const OUT = "screenshots/fix-tv-scroll";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const hash = (token) => createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const prisma = new PrismaClient();

const TV_UA =
  "Mozilla/5.0 (Linux; Android 9; BRAVIA 4K GB ATV3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const PHONE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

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

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
if (!nico) throw new Error("Nico fehlt");
const nicoToken = await sessionToken(nico.id, "ADMIN");

const dayKey = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const monday = (() => {
  const d = new Date(`${dayKey}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
})();
// ISO-Woche wie lib/date.
const isoWeekKey = (ymd) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};
const weekKey = isoWeekKey(dayKey);

async function resetDraw() {
  await prisma.weekDraw.deleteMany({ where: { weekKey } });
}
async function drawCount() {
  return prisma.weekDraw.count({ where: { weekKey } });
}

const libDirs = readFileSync("/tmp/playlibs/dirs.txt", "utf8").trim().split("\n").join(":");
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: libDirs,
    FONTCONFIG_FILE: "/tmp/playlibs/fonts.conf",
  },
});

const results = { mode: MODE, base: BASE, weekKey, date: new Date().toISOString(), runs: {} };
const consoleErrors = [];

async function newContext({ viewport, userAgent, hasTouch = false }) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    userAgent,
    hasTouch,
  });
  await ctx.addCookies([
    { name: "hausboard_session", value: nicoToken, url: BASE, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}

function wire(page, label) {
  page.on("pageerror", (err) => consoleErrors.push({ label, kind: "pageerror", text: String(err) }));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push({ label, kind: "console", text: msg.text() });
  });
}

async function state(page) {
  return page.evaluate(() => {
    const detail = document.querySelector(".detail__main");
    const scroller = document.scrollingElement;
    const active = document.activeElement;
    const describe = (el) => {
      if (!el || el === document.body) return { tag: "BODY", text: "" };
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
        cls: el.className && typeof el.className === "string" ? el.className.slice(0, 80) : "",
        rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) },
        inView: r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth,
        outline: getComputedStyle(el).outline,
      };
    };
    return {
      path: location.pathname,
      innerHeight: window.innerHeight,
      docScrollTop: Math.round((scroller?.scrollTop ?? 0) * 10) / 10,
      docMaxScroll: Math.round(((scroller?.scrollHeight ?? 0) - (scroller?.clientHeight ?? 0)) * 10) / 10,
      detail: detail
        ? {
            scrollTop: Math.round(detail.scrollTop * 10) / 10,
            maxScroll: Math.round((detail.scrollHeight - detail.clientHeight) * 10) / 10,
            clientHeight: detail.clientHeight,
          }
        : null,
      active: describe(active),
    };
  });
}

const log = (key, value) => {
  results.runs[key] = value;
  console.log(`• ${key}: ${JSON.stringify(value)}`);
};

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

async function run(name, fn) {
  try {
    await fn();
  } catch (error) {
    consoleErrors.push({ label: name, kind: "script", text: String(error) });
    console.log(`!! ${name}: ${String(error).slice(0, 300)}`);
  }
}

// ---------------------------------------------------------------- TV-Kontext
const tvCtx = await newContext({ viewport: { width: 1920, height: 1080 }, userAgent: TV_UA });

if (MODE === "before") {
  await run("before-woche-zug", async () => {
    await resetDraw();
    const page = await tvCtx.newPage();
    wire(page, "before-woche-zug");
    await page.goto(`${BASE}/woche/zug`, { waitUntil: "networkidle" });
    await sleep(600);
    const start = await state(page);
    const button = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((el) => el.textContent?.includes("Wochenzug starten"));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), inView: r.top < innerHeight && r.bottom > 0 };
    });
    await shot(page, "01-vorher-woche-zug-1920");
    await page.keyboard.press("ArrowDown");
    await sleep(800);
    const afterDown = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(800);
    const afterDown2 = await state(page);
    await page.keyboard.press("Enter");
    await sleep(600);
    const afterEnter = await state(page);
    const confirmVisible = await page.evaluate(() => Boolean(document.querySelector(".zugp__confirm")));
    const draws = await drawCount();
    // Zustand vom Gerät: „Jetzt ziehen?“-Karte ist offen und unten abgeschnitten.
    await page.locator("button", { hasText: "Wochenzug starten" }).click();
    await sleep(400);
    const confirmOpen = await state(page);
    const confirmConfirmButton = await page.evaluate(() => {
      const b = [...document.querySelectorAll(".zugp__confirm button")].find((el) =>
        (el.textContent ?? "").includes("jetzt ziehen"),
      );
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), inView: r.top < innerHeight && r.bottom > 0 && r.bottom <= innerHeight };
    });
    await shot(page, "02-vorher-bestaetigung-1920");
    await page.keyboard.press("ArrowDown");
    await sleep(900);
    await page.keyboard.press("ArrowDown");
    await sleep(900);
    const confirmAfterDown = await state(page);
    await page.keyboard.press("Enter");
    await sleep(500);
    const confirmAfterEnter = await state(page);
    const drawsAfter = await drawCount();
    await shot(page, "03-vorher-bestaetigung-nach-pfeil-enter-1920");
    log("before-woche-zug", {
      startPath: start.path,
      startDetail: start.detail,
      startButton: button,
      afterArrowDown: { detail: afterDown.detail, active: afterDown.active, docScrollTop: afterDown.docScrollTop },
      afterArrowDown2: { detail: afterDown2.detail, active: afterDown2.active },
      afterEnter: { detail: afterEnter.detail, active: afterEnter.active, confirmVisible, draws },
      confirmOpen: { detail: confirmOpen.detail, active: confirmOpen.active, button: confirmConfirmButton },
      confirmAfterDown: { detail: confirmAfterDown.detail, active: confirmAfterDown.active },
      confirmAfterEnter: { detail: confirmAfterEnter.detail, active: confirmAfterEnter.active, draws: drawsAfter },
    });
    await page.close();
  });
} else {
  await run("tv-woche-zug", async () => {
    await resetDraw();
    const page = await tvCtx.newPage();
    wire(page, "tv-woche-zug");
    let postStatus = null;
    page.on("response", async (res) => {
      if (res.url().endsWith("/api/tv/zug") && res.request().method() === "POST") {
        postStatus = res.status();
      }
    });
    await page.goto(`${BASE}/woche/zug`, { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/tv/zug", { timeout: 15000 });
    await page.waitForSelector(".tvzug", { timeout: 15000 });
    await page.waitForSelector('.tvzug [data-zug-btn]', { timeout: 15000 });
    await sleep(400);
    const arrive = await state(page);
    const button = await page.evaluate(() => {
      const b = [...document.querySelectorAll(".tvzug button")].find((el) => el.textContent?.includes("Jetzt ziehen"));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      return {
        text: b.textContent.trim(),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        height: Math.round(r.height),
        fontSize: cs.fontSize,
        inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
      };
    });
    await shot(page, "03-nachher-tv-zug-taste-1920");
    // Pfeil runter + OK (Enter) auf der Fernbedienung.
    await page.keyboard.press("ArrowDown");
    await sleep(300);
    const afterDown = await state(page);
    const focusStillButton = await page.evaluate(() => (document.activeElement?.textContent ?? "").includes("Jetzt ziehen"));
    await page.keyboard.press("Enter");
    await sleep(750);
    const animating = await page.evaluate(() => ({
      phase: document.querySelector(".tvzug")?.getAttribute("data-phase") ?? null,
      cardVisible: Boolean(document.querySelector(".tvzug__stage .tvzug__card:not(.is-hidden)")),
    }));
    await shot(page, "04-nachher-tv-zug-animation-1920");
    let phase = animating.phase;
    for (let i = 0; i < 40 && phase !== "result"; i += 1) {
      await sleep(400);
      phase = await page.evaluate(() => document.querySelector(".tvzug")?.getAttribute("data-phase") ?? null);
    }
    await sleep(400);
    const draws = await drawCount();
    const resultText = await page.evaluate(() => {
      const room = document.querySelector(".tvzug");
      return (room?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    });
    await shot(page, "05-nachher-tv-zug-ergebnis-1920");
    log("tv-woche-zug", {
      arrivedPath: arrive.path,
      button,
      afterArrowDown: { active: afterDown.active, focusStillButton },
      enter: { postStatus, animatingPhase: animating.phase, cardVisible: animating.cardVisible, finalPhase: phase, draws, resultText },
    });
    await page.close();
  });

  await run("tv-haus-scroll", async () => {
    const page = await tvCtx.newPage();
    wire(page, "tv-haus-scroll");
    await page.goto(`${BASE}/haus`, { waitUntil: "networkidle" });
    await page.waitForSelector(".detail__main", { timeout: 15000 });
    await page.evaluate(() => {
      const d = document.querySelector(".detail__main");
      if (d) d.scrollTop = 0;
    });
    await sleep(300);
    const initial = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(1100);
    const afterArrowDown = await state(page);
    await shot(page, "06-nachher-haus-nach-pfeil-runter-1920");
    await page.keyboard.press("PageDown");
    await sleep(1100);
    const afterPageDown = await state(page);
    // Bis ans Ende scrollen.
    for (let i = 0; i < 12; i += 1) {
      const s = await state(page);
      if (s.detail && s.detail.maxScroll - s.detail.scrollTop <= 1) break;
      await page.keyboard.press("PageDown");
      await sleep(900);
    }
    const atBottom = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(400);
    const focusAfterEdge = await state(page);
    await shot(page, "07-nachher-haus-ende-fokus-1920");
    // Pfeil hoch scrollt zurück.
    await page.keyboard.press("ArrowUp");
    await sleep(1100);
    const afterUp = await state(page);
    log("tv-haus-scroll", {
      initial: { path: initial.path, detail: initial.detail },
      afterArrowDown: { detail: afterArrowDown.detail, delta: Math.round((afterArrowDown.detail.scrollTop - initial.detail.scrollTop) * 10) / 10 },
      afterPageDown: { detail: afterPageDown.detail, delta: Math.round((afterPageDown.detail.scrollTop - afterArrowDown.detail.scrollTop) * 10) / 10 },
      atBottom: { detail: atBottom.detail, active: atBottom.active },
      focusAfterEdge: { detail: focusAfterEdge.detail, active: focusAfterEdge.active },
      afterArrowUp: { detail: afterUp.detail, delta: Math.round((afterUp.detail.scrollTop - focusAfterEdge.detail.scrollTop) * 10) / 10 },
    });
    await page.close();
  });

  await run("tv-essen-scroll", async () => {
    const page = await tvCtx.newPage();
    wire(page, "tv-essen-scroll");
    await page.goto(`${BASE}/essen`, { waitUntil: "networkidle" });
    await sleep(300);
    const initial = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(1100);
    const afterDown = await state(page);
    await shot(page, "08-nachher-essen-nach-pfeil-runter-1920");
    log("tv-essen-scroll", {
      initial: { docScrollTop: initial.docScrollTop, docMaxScroll: initial.docMaxScroll },
      afterArrowDown: { docScrollTop: afterDown.docScrollTop, active: afterDown.active, delta: Math.round((afterDown.docScrollTop - initial.docScrollTop) * 10) / 10 },
    });
    await page.close();
  });

  await run("tv-woche-scroll", async () => {
    const page = await tvCtx.newPage();
    wire(page, "tv-woche-scroll");
    await page.goto(`${BASE}/woche`, { waitUntil: "networkidle" });
    await sleep(400);
    const initial = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(1000);
    const afterDown = await state(page);
    await shot(page, "09-nachher-woche-tv-1920");
    log("tv-woche-scroll", {
      initial: { docScrollTop: initial.docScrollTop, docMaxScroll: initial.docMaxScroll, detail: initial.detail, active: initial.active },
      afterArrowDown: { docScrollTop: afterDown.docScrollTop, active: afterDown.active },
    });
    await page.close();
  });

  await run("tv-kistenstaffel-scroll", async () => {
    const page = await tvCtx.newPage();
    wire(page, "tv-kistenstaffel-scroll");
    await page.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "networkidle" });
    await sleep(500);
    const initial = await state(page);
    await page.keyboard.press("ArrowDown");
    await sleep(1100);
    const afterDown = await state(page);
    await shot(page, "10-nachher-kistenstaffel-nach-pfeil-runter-1920");
    log("tv-kistenstaffel-scroll", {
      initial: { docScrollTop: initial.docScrollTop, docMaxScroll: initial.docMaxScroll, detail: initial.detail },
      afterArrowDown: { docScrollTop: afterDown.docScrollTop, delta: Math.round((afterDown.docScrollTop - initial.docScrollTop) * 10) / 10, active: afterDown.active },
    });
    await page.close();
  });
}

await run("tv-carousel-doppelschutz", async () => {
  const page = await tvCtx.newPage();
  wire(page, "tv-carousel-doppelschutz");
  await page.goto(`${BASE}/bereich/spiele`, { waitUntil: "networkidle" });
  await page.waitForSelector(".stage__track", { timeout: 15000 });
  await sleep(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  const activeCard = () =>
    page.evaluate(() => {
      const el = document.querySelector('.stage__track [data-active="true"]');
      return el?.getAttribute("data-card") ?? null;
    });
  const before = await activeCard();
  // Vorbehandeltes Ereignis (wie das Karussell auf stage__track): darf nicht doppelt wirken.
  const handled = await page.evaluate(async () => {
    window.scrollTo(0, 0);
    const start = document.scrollingElement.scrollTop;
    const guard = (event) => event.preventDefault();
    document.addEventListener("keydown", guard);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    document.removeEventListener("keydown", guard);
    await new Promise((r) => setTimeout(r, 900));
    return {
      scrollBefore: Math.round(start * 10) / 10,
      scrollAfter: Math.round(document.scrollingElement.scrollTop * 10) / 10,
      active: document.activeElement === document.body ? "BODY" : document.activeElement?.tagName,
      tvFocus: Boolean(document.querySelector(".tv-fokus")),
    };
  });
  await page.evaluate(() => {
    const active = document.querySelector('.stage__track [data-active="true"] a, .stage__track [data-active="true"] [tabindex="0"]');
    if (active instanceof HTMLElement) active.focus();
  });
  await page.keyboard.press("ArrowDown");
  await sleep(900);
  const afterDown = await activeCard();
  const scrollAfterCardDown = await page.evaluate(() => Math.round(document.scrollingElement.scrollTop * 10) / 10);
  await page.keyboard.press("ArrowRight");
  await sleep(450);
  const afterRight = await activeCard();
  log("tv-carousel-doppelschutz", {
    focused: await page.evaluate(() => (document.activeElement?.textContent ?? "").trim().slice(0, 40)),
    before,
    afterDown,
    afterRight,
    scrollAfterCardDown,
    handled,
  });
  await page.close();
});

// ------------------------------------------------- Desktop mit Maus/Tastatur
await run("desktop-1920-unveraendert", async () => {
  const ctx = await newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  wire(page, "desktop-1920-unveraendert");
  await page.goto(`${BASE}/woche/zug`, { waitUntil: "networkidle" });
  await sleep(800);
  const start = await state(page);
  await page.keyboard.press("ArrowDown");
  await sleep(800);
  const afterDown = await state(page);
  const hasTvFocus = await page.evaluate(() => Boolean(document.querySelector(".tv-fokus")));
  log("desktop-1920-unveraendert", {
    path: start.path,
    detail: start.detail,
    afterArrowDown: { path: afterDown.path, detail: afterDown.detail, active: afterDown.active, hasTvFocus },
  });
  await shot(page, "11-desktop-1920-woche-zug-unveraendert");
  await ctx.close();
});

// ---------------------------------------------------------------- Handy
await run("handy-390-unveraendert", async () => {
  const ctx = await newContext({ viewport: { width: 390, height: 844 }, userAgent: PHONE_UA, hasTouch: true });
  const page = await ctx.newPage();
  wire(page, "handy-390-unveraendert");
  await page.goto(`${BASE}/woche/zug`, { waitUntil: "networkidle" });
  await sleep(800);
  const start = await state(page);
  await page.keyboard.press("ArrowDown");
  await sleep(500);
  const afterDown = await state(page);
  const hasTvFocus = await page.evaluate(() => Boolean(document.querySelector(".tv-fokus")));
  log("handy-390-unveraendert", {
    path: start.path,
    detail: start.detail,
    afterArrowDown: { detail: afterDown.detail, active: afterDown.active, hasTvFocus },
  });
  await shot(page, "12-handy-390-woche-zug-unveraendert");
  await ctx.close();
});

results.consoleErrors = consoleErrors;
const file = `${OUT}/messwerte-${MODE}.json`;
writeFileSync(file, JSON.stringify(results, null, 2));
console.log(`Rohwerte: ${file}`);
console.log(`Konsolenfehler: ${consoleErrors.length}`);
await browser.close();
await prisma.$disconnect();
