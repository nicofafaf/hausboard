import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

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
const nicoToken = await sessionToken(nico.id, "ADMIN");
const selinaToken = await sessionToken(selina.id, "ADMIN");
const lukasToken = await sessionToken(lukas.id, "ADMIN");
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
async function phoneContext(token) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: "de-DE",
  });
  await ctx.addCookies([
    { name: "hausboard_session", value: token, url: SUN, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}
async function tvContext() {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE" });
  await ctx.addCookies([
    { name: "hausboard_tv", value: tvToken, url: SUN, httpOnly: true, sameSite: "Lax" },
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
    const targets = [...scope.querySelectorAll("a, button, input, select, summary")].filter(visible);
    const sizes = targets.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent || el.getAttribute("aria-label") || el.getAttribute("name") || "").trim().slice(0, 30),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    return {
      kleinsterText: minFont,
      textUnter16: fonts.filter((f) => f.size < 16),
      kleinsteTaste: sizes.reduce((a, b) => (b.h < a.h ? b : a), sizes[0] ?? { h: 0, w: 0, text: "" }),
      zieleUnter44: sizes.filter((s) => s.h < 44),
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
    const over = [...scope.querySelectorAll("*")]
      .filter((el) => visible(el) && el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== "visible")
      .map((el) => `${typeof el.className === "string" ? el.className : el.tagName}:${el.scrollHeight}/${el.clientHeight}`);
    return {
      kleinsterText: minFont,
      textUnter28: fonts.filter((f) => f.size < 28),
      kleinsteTaste: sizes.reduce((a, b) => (b.h < a.h ? b : a), sizes[0] ?? { h: 0, text: "" }),
      zieleUnter44: sizes.filter((s) => s.h < 44),
      scrollX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
      seitenhoehe: document.documentElement.scrollHeight,
      fensterhoehe: window.innerHeight,
      ueberlauf: over,
    };
  }, rootSel);
}

const weekEntries = async () =>
  (await prisma.talerEntry.findMany({ select: { ref: true, amount: true } })).filter((e) =>
    e.ref.includes("wochenbonus"),
  );

// ============================================================================
// B. Sonntag, 27.12.2026 (Server 3112)
// ============================================================================
log("B. Messdatum", "Sonntag, 27.12.2026");
const nicoCtx = await phoneContext(nicoToken);

const home = await nicoCtx.newPage();
watch(home, "home-sun");
await home.goto(`${SUN}/`, { waitUntil: "load" });
await sleep(500);
log("B1 Startseite Sonntag", {
  sonntagHinweis: (await home.locator(".home__sonntag").textContent().catch(() => "fehlt")).trim(),
  tagKachel: (await home.locator(".home__tagtile").textContent()).trim(),
});
await home.screenshot({ path: `${OUT}/09-handy-start-sonntag-390.png` });

const tag = await nicoCtx.newPage();
watch(tag, "tag-sun");
await tag.goto(`${SUN}/tag`, { waitUntil: "load" });
await sleep(600);
log("B2 /tag Sonntag", {
  hinweis: (await tag.locator(".tagpage__sunday").textContent().catch(() => "fehlt")).trim(),
  datum: (await tag.locator(".tagpage__date").textContent()).trim(),
  masse: await phoneMetrics(tag, ".tagpage"),
});
await tag.screenshot({ path: `${OUT}/10-handy-tag-sonntag-390.png` });

// B3: /sonntag Schritt (a): Abschluss ---------------------------------------
log("B3 Taler-Buchungen vor dem Sonntagsritual", await weekEntries());
const snt = await nicoCtx.newPage();
watch(snt, "sonntag");
await snt.goto(`${SUN}/sonntag`, { waitUntil: "load" });
await snt.waitForSelector(".snt", { timeout: 8000 });
await sleep(700);
const entriesAfterLoad = await weekEntries();
log("B3 /sonntag Schritt a", {
  titel: (await snt.locator(".snt__title").textContent()).trim(),
  schritt: (await snt.locator(".snt__heading").textContent()).trim(),
  woche: (await snt.locator(".snt__week").textContent()).trim(),
  gross: (await snt.locator(".snt__bignum").textContent()).trim(),
  personen: await snt.locator(".snt__person").allTextContents(),
  meta: (await snt.locator(".snt__meta").first().textContent()).trim(),
  masse: await phoneMetrics(snt, ".snt"),
  buchungenNachSeite: entriesAfterLoad,
});
await snt.screenshot({ path: `${OUT}/11-handy-sonntag-abschluss-390.png` });

await snt.getByRole("button", { name: "Woche abschließen" }).click();
await snt.waitForFunction(() => location.search.includes("schritt=1"), null, { timeout: 8000 });
await sleep(700);
const entriesAfterClick = await weekEntries();
log("B3 Woche abschließen (Klick)", {
  url: snt.url().replace(SUN, ""),
  hinweis: (await snt.locator(".snt__notice").textContent().catch(() => "kein Hinweis")).trim(),
  titel: (await snt.locator(".snt__title").textContent()).trim(),
  buchungen: entriesAfterClick,
  anzahlGleich: entriesAfterLoad.length === entriesAfterClick.length,
  summe: entriesAfterClick.reduce((a, b) => a + b.amount, 0),
});
await snt.screenshot({ path: `${OUT}/12-handy-sonntag-rueckblick-390.png` });
log("B4 /sonntag Schritt b Maße", await phoneMetrics(snt, ".snt"));
log("B4 Rückblick", {
  kacheln: await snt.locator(".snt__tile").allTextContents(),
  balken: await snt.locator(".snt__bar").getAttribute("aria-valuetext"),
  meta: (await snt.locator(".snt__meta").last().textContent()).trim(),
});

// Nochmal abschließen: zurück zu Schritt a und erneut klicken.
await snt.goto(`${SUN}/sonntag?schritt=0`, { waitUntil: "load" });
await snt.waitForSelector(".snt");
await sleep(500);
await snt.getByRole("button", { name: "Woche abschließen" }).click();
await snt.waitForFunction(() => location.search.includes("schritt=1"), null, { timeout: 8000 });
await sleep(500);
const entriesSecond = await weekEntries();
log("B3 Zweiter Klick (kein Doppelbuchen)", {
  hinweis: (await snt.locator(".snt__notice").textContent().catch(() => "kein Hinweis")).trim(),
  anzahl: entriesSecond.length,
  summe: entriesSecond.reduce((a, b) => a + b.amount, 0),
});

// B5: /sonntag Schritt (c): Budget -------------------------------------------
await snt.goto(`${SUN}/sonntag?schritt=2`, { waitUntil: "load" });
await snt.waitForSelector(".snt");
await sleep(600);
await snt.screenshot({ path: `${OUT}/13-handy-sonntag-budget-390.png` });
log("B5 /sonntag Schritt c", {
  titel: (await snt.locator(".snt__heading").textContent()).trim(),
  meta: (await snt.locator(".snt__meta").first().textContent()).trim(),
  masse: await phoneMetrics(snt, ".snt"),
});
// Ungültige Eingabe wird abgefangen.
await snt.locator('input[name="budget"]').fill("abc");
await snt.getByRole("button", { name: "Budget speichern" }).click();
await snt.waitForFunction(() => location.search.includes("fehler="), null, { timeout: 8000 });
await sleep(400);
log("B5 Ungültiges Budget", {
  hinweis: (await snt.locator(".snt__notice--error").textContent().catch(() => "kein Fehlerhinweis")).trim(),
});
await snt.locator('input[name="budget"]').fill("150");
await snt.getByRole("button", { name: "Budget speichern" }).click();
await snt.waitForFunction(() => location.search.includes("schritt=3"), null, { timeout: 8000 });
await sleep(700);
const budgetRow = await prisma.setting.findUnique({ where: { key: "mealBudgetCents" } });
log("B5 Budget gespeichert", {
  url: snt.url().replace(SUN, ""),
  setting: budgetRow?.value,
  hinweis: (await snt.locator(".snt__notice").textContent().catch(() => "kein Hinweis")).trim(),
});

// B6: /sonntag Schritt (d): Ausblick -----------------------------------------
await sleep(400);
await snt.screenshot({ path: `${OUT}/14-handy-sonntag-ausblick-390.png` });
log("B6 /sonntag Schritt d", {
  titel: (await snt.locator(".snt__heading").textContent()).trim(),
  woche: (await snt.locator(".snt__week").textContent()).trim(),
  rotation: await snt.locator(".snt__person").allTextContents(),
  muell: await snt.locator(".snt__wasterow").allTextContents(),
  masse: await phoneMetrics(snt, ".snt"),
});

// Budget vorbelegt?
await snt.goto(`${SUN}/sonntag?schritt=2`, { waitUntil: "load" });
await snt.waitForSelector(".snt");
await sleep(400);
log("B5 Budget vorbelegt", await snt.locator('input[name="budget"]').inputValue());

// ============================================================================
// C. TV am Sonntag: Fernbedienung, /tv/muell und /tv/sonntag
// ============================================================================
const tvCtx = await tvContext();
const tv = await tvCtx.newPage();
watch(tv, "tv-sun");
await tv.goto(`${SUN}/tv/buehne`, { waitUntil: "load" });
await tv.waitForSelector(".tvb__paircode", { timeout: 15000 });
const pairCode = (await tv.textContent(".tvb__paircode")).trim();

const rem = await nicoCtx.newPage();
watch(rem, "remote");
await rem.goto(`${SUN}/fernbedienung`, { waitUntil: "load" });
await rem.waitForSelector("#tvr-code", { timeout: 10000 });
await rem.fill("#tvr-code", pairCode);
await rem.getByRole("button", { name: "Koppeln" }).click();
await rem.waitForSelector(".tvr__preview", { timeout: 10000 });
await sleep(900);
log("C1 Fernbedienung Tasten", {
  ansichten: await rem.locator(".tvr__areas button").allTextContents(),
  vorschau: (await rem.locator(".tvr__ptitle").textContent()).trim(),
});

await rem.getByRole("button", { name: "Müllkarte", exact: true }).click();
await tv.waitForURL(`${SUN}/tv/muell`, { timeout: 10000 });
await tv.waitForSelector(".mtv", { timeout: 10000 });
await sleep(1600);
log("C2 /tv/muell per Fernbedienung", {
  tvUrl: tv.url().replace(SUN, ""),
  vorschauTitel: (await rem.locator(".tvr__ptitle").textContent()).trim(),
  vorschauHinweis: (await rem.locator(".tvr__phint").textContent()).trim(),
  naechster: (await tv.locator(".mtv__next").textContent()).trim(),
  danach: await tv.locator(".mtv__row").allTextContents(),
  masse: await tvMetrics(tv, ".mtv"),
});
await tv.screenshot({ path: `${OUT}/15-tv-muell-1920.png` });
await rem.screenshot({ path: `${OUT}/16-handy-fernbedienung-390.png`, fullPage: true });

await rem.getByRole("button", { name: "Sonntag", exact: true }).click();
await tv.waitForURL(`${SUN}/tv/sonntag`, { timeout: 10000 });
await tv.waitForSelector(".stv", { timeout: 10000 });
await sleep(1600);
const steps = [
  ["17-tv-sonntag-abschluss-1920.png", "abschluss"],
  ["18-tv-sonntag-rueckblick-1920.png", "rueckblick"],
  ["19-tv-sonntag-budget-1920.png", "budget"],
  ["20-tv-sonntag-ausblick-1920.png", "ausblick"],
];
for (let i = 0; i < steps.length; i += 1) {
  if (i > 0) {
    await tv.locator(".stv__btn--main").click();
    await sleep(1300);
  }
  const [file, name] = steps[i];
  await tv.screenshot({ path: `${OUT}/${file}` });
  log(`C3 /tv/sonntag Schritt ${i + 1} (${name})`, {
    step: await tv.getAttribute(".stv", "data-step"),
    titel: (await tv.locator(".stv__title").textContent()).trim(),
    inhalt: (await tv.locator(".stv__panel").innerText()).replace(/\n+/g, " | ").slice(0, 420),
    masse: await tvMetrics(tv, ".stv"),
    vorschauTitel: (await rem.locator(".tvr__ptitle").textContent()).trim(),
    vorschauHinweis: (await rem.locator(".tvr__phint").textContent()).trim(),
  });
}

// Wischen am TV: von Schritt 4 zurück zu Schritt 3.
const box = await tv.locator(".stv").boundingBox();
await tv.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
await tv.mouse.down();
await tv.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 6 });
await tv.mouse.up();
await sleep(900);
log("C4 Wischen am TV", {
  stepNachWischRechts: await tv.getAttribute(".stv", "data-step"),
  titel: (await tv.locator(".stv__title").textContent()).trim(),
});
await tv.keyboard.press("Home");
await tv.keyboard.press("ArrowRight");
await sleep(900);
log("C4 Pfeiltaste rechts", {
  stepNachPfeil: await tv.getAttribute(".stv", "data-step"),
});
// Zurück-Taste am Handy führt zurück zur Bühne.
await rem.getByRole("button", { name: "Zurück", exact: true }).first().click();
await tv.waitForURL(`${SUN}/tv/buehne`, { timeout: 10000 });
await sleep(600);
log("C4 Zurück in der Fernbedienung führt zur Bühne", tv.url().replace(SUN, ""));

// TV 1280x720 für /tv/muell und /tv/sonntag (kleinere TVs).
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.goto(`${SUN}/tv/muell`, { waitUntil: "load" });
await tv.waitForSelector(".mtv");
await sleep(900);
log("C5 /tv/muell 1280x720", await tvMetrics(tv, ".mtv"));
await tv.screenshot({ path: `${OUT}/21-tv-muell-1280x720.png` });
await tv.goto(`${SUN}/tv/sonntag`, { waitUntil: "load" });
await tv.waitForSelector(".stv");
await sleep(900);
log("C5 /tv/sonntag 1280x720 Schritt 1", await tvMetrics(tv, ".stv"));
await tv.locator(".stv__btn--main").click();
await tv.locator(".stv__btn--main").click();
await tv.locator(".stv__btn--main").click();
await sleep(900);
log("C5 /tv/sonntag 1280x720 Schritt 4", await tvMetrics(tv, ".stv"));
await tv.screenshot({ path: `${OUT}/22-tv-sonntag-ausblick-1280x720.png` });

// Andere Personen: Selina und Lukas sehen ihre eigenen Daten.
for (const [name, token] of [["Selina", selinaToken], ["Lukas", lukasToken]]) {
  const ctx = await phoneContext(token);
  const p = await ctx.newPage();
  watch(p, `tag-${name}`);
  await p.goto(`${SUN}/tag`, { waitUntil: "load" });
  await sleep(500);
  log(`C6 /tag ${name}`, {
    name: (await p.locator(".tagpage__name").textContent()).trim(),
    stats: await p.locator(".tagpage__stat").allTextContents(),
    gerät: (await p.locator(".tagpage__statval--duty").textContent()).trim(),
  });
  await ctx.close();
}

log("Konsolenfehler", errors.length);
await browser.close();
await prisma.$disconnect();
writeFileSync(`${OUT}/messwerte-teil2.json`, JSON.stringify({ results, errors }, null, 2));
console.log("Teil 2 fertig, Fehler:", errors.length);
