import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const OUT = "screenshots/runde-tv-fernbedienung";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const hash = (token) =>
  createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const prisma = new PrismaClient();

// Sauberer Ausgangszustand für die Runde.
await prisma.tvRemote.deleteMany({});
await prisma.tvPairCode.deleteMany({});
await prisma.tvRemoteState.deleteMany({});
await prisma.tvScreenReport.deleteMany({});
await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } });
await prisma.tvStage.deleteMany({});
// Echte Mülltermine für die Runde: Restmüll heute, Bio in zwei Tagen.
const dayKey = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const inDays = (n) => {
  const d = new Date(`${dayKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
await prisma.wasteSchedule.upsert({
  where: { kind: "rest" },
  update: { rhythm: "weekly", startOn: dayKey, source: "MANUAL", termsJson: null },
  create: { kind: "rest", rhythm: "weekly", startOn: dayKey, source: "MANUAL" },
});
await prisma.wasteSchedule.upsert({
  where: { kind: "bio" },
  update: { rhythm: "every_2_weeks", startOn: inDays(1), source: "MANUAL", termsJson: null },
  create: { kind: "bio", rhythm: "every_2_weeks", startOn: inDays(1), source: "MANUAL" },
});

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const selinaPerson = await prisma.person.findFirst({ where: { name: "Selina" } });
const anna = await prisma.person.upsert({
  where: { id: "gast-anna" },
  update: { active: true, expiresAt: new Date(Date.now() + 86_400_000) },
  create: {
    id: "gast-anna",
    name: "Anna",
    role: "GUEST",
    active: true,
    expiresAt: new Date(Date.now() + 86_400_000),
  },
});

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

const tvSession = await prisma.session.create({
  data: {
    tokenHash: hash(randomBytes(32).toString("base64url")),
    personId: null,
    role: "TV",
    deviceName: "TV",
    expiresAt: new Date(Date.now() + 180 * 24 * 3600_000),
  },
});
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
const selinaToken = await sessionToken(selinaPerson.id, "ADMIN");
const annaToken = await sessionToken(anna.id, "GUEST");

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
browser.on("disconnected", () => console.log("!! browser disconnected"));
const results = [];
const log = (name, value) => {
  results.push({ name, value });
  console.log(`• ${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
};

async function phoneContext(token, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: "de-DE",
  });
  await ctx.addCookies([
    { name: "hausboard_session", value: token, url: BASE, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}

// --- 1. TV ------------------------------------------------------------------
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE" });
await tvCtx.addCookies([
  { name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" },
]);
const tv = await tvCtx.newPage();
const tvErrors = [];
tv.on("pageerror", (e) => { tvErrors.push(String(e)); console.log("!! tv pageerror", String(e)); });
tv.on("crash", () => console.log("!! tv crashed"));
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "load" });
await tv.waitForSelector(".tvb__paircode", { timeout: 15000 });
const pairCode = (await tv.textContent(".tvb__paircode")).trim();
log("TV zeigt Kopplungscode", pairCode.replace(/\d/g, (d, i) => (i < 2 ? d : "•")));
log("TV Paircode Format", /^\d{6}$/.test(pairCode));
await tv.screenshot({ path: `${OUT}/01-tv-heute-kopplungscode-1920.png` });

// --- 2. Handy Nico: ein Tipp von der Startseite zur Fernbedienung -----------
const nicoCtx = await phoneContext(nicoToken);
const phone = await nicoCtx.newPage();
phone.on("pageerror", (e) => console.log("!! phone pageerror", String(e)));
phone.on("crash", () => console.log("!! phone crashed"));
phone.on("console", (m) => { if (m.type() === "error") console.log("!! phone console", m.text()); });
await phone.goto(`${BASE}/`, { waitUntil: "load" });
const tvNav = phone.locator('.bottomnav a[href="/fernbedienung"]');
log("Startseite: TV-Knopf in der unteren Leiste", await tvNav.count());
log("Startseite: TV-Knopf oben", await phone.locator('a.home__tvopen[href="/fernbedienung"]').count());
await phone.screenshot({ path: `${OUT}/02-handy-start-390.png` });
await tvNav.click();
await phone.waitForURL(`${BASE}/fernbedienung`);
await phone.waitForSelector("#tvr-code");
log("Ein Tipp öffnet Fernbedienung", phone.url().endsWith("/fernbedienung"));
await phone.screenshot({ path: `${OUT}/03-handy-koppeln-390.png` });

// Koppeln mit falschem Code -> Fehler, dann richtig.
await phone.fill("#tvr-code", "000000");
await phone.getByRole("button", { name: "Koppeln" }).click();
await phone.waitForSelector("#tvr-pairerror");
log("Falscher Code wird abgelehnt", (await phone.textContent("#tvr-pairerror")).trim());

await phone.fill("#tvr-code", pairCode);
await phone.getByRole("button", { name: "Koppeln" }).click();
await phone.waitForSelector(".tvr__preview", { timeout: 10000 });
await phone.waitForSelector(".tvr__ptitle");
log("Nach Code gekoppelt", await phone.locator(".tvr__preview").count());

// Kopplung bleibt nach Neuladen bestehen.
await phone.reload({ waitUntil: "load" });
await phone.waitForSelector(".tvr__preview", { timeout: 10000 });
log("Kopplung bleibt nach Neuladen", await phone.locator("#tvr-code").count() === 0);

// Vorschau zeigt echten TV-Stand.
await sleep(600);
const previewBefore = await phone.evaluate(() => ({
  title: document.querySelector(".tvr__ptitle")?.textContent,
  hint: document.querySelector(".tvr__phint")?.textContent,
  status: document.querySelector(".tvr__status")?.textContent,
}));
log("Vorschau am Handy (vom TV gemeldet)", previewBefore);

// Aufwärmen: eine echte Eingabe, damit Hydration und erster Abruf stehen.
{
  const warm = tv.waitForFunction(
    () => document.querySelector(".tvb")?.getAttribute("data-stage") === "heute",
    { timeout: 3000 },
  );
  await phone.getByRole("button", { name: "Heute", exact: true }).click();
  await warm;
  await sleep(800);
}

// --- 3. Reaktionszeit: Tipp am Handy bis sichtbare Änderung am TV ----------
const AREAS = [
  ["Müll", "muell"],
  ["Essen", "essen"],
  ["Heute", "heute"],
  ["Haus", "haus"],
  ["Spiele", "spiele"],
  ["Haushalt", "haushalt"],
];
const latencies = [];
for (let round = 0; round < 3; round += 1) {
  for (const [label, stage] of AREAS) {
    const wait = tv.waitForFunction(
      (s) => document.querySelector(".tvb")?.getAttribute("data-stage") === s,
      stage,
      { timeout: 3000, polling: "raf" },
    );
    await sleep(150);
    const t0 = Date.now();
    await phone.getByRole("button", { name: label, exact: true }).click();
    await wait;
    latencies.push({ label, ms: Date.now() - t0 });
  }
}
const values = latencies.map((l) => l.ms);
const avg = values.reduce((a, b) => a + b, 0) / values.length;
const sorted = [...values].sort((a, b) => a - b);
const median = sorted[Math.floor(sorted.length / 2)];
log("Reaktionszeit Messwerte (ms)", values);
log("Reaktionszeit Mittel / Median / Min / Max (ms)", {
  mittel: Math.round(avg * 10) / 10,
  median,
  min: sorted[0],
  max: sorted[sorted.length - 1],
  messungen: values.length,
});

// Screenshots der TV-Bereiche 1920x1080.
for (const [label, stage, file] of [
  ["Haushalt", "haushalt", "04-tv-haushalt-1920.png"],
  ["Haus", "haus", "05-tv-haus-1920.png"],
  ["Müll", "muell", "06-tv-muell-1920.png"],
  ["Essen", "essen", "07-tv-essen-1920.png"],
  ["Spiele", "spiele", "08-tv-spiele-1920.png"],
  ["Heute", "heute", "09-tv-heute-1920.png"],
]) {
  await phone.getByRole("button", { name: label, exact: true }).click();
  await tv.waitForFunction(
    (s) => document.querySelector(".tvb")?.getAttribute("data-stage") === s,
    stage,
    { timeout: 3000 },
  );
  await sleep(800);
  await tv.screenshot({ path: `${OUT}/${file}` });
}

// --- 4. „Nico steuert“ am TV ------------------------------------------------
await phone.getByRole("button", { name: "Haushalt", exact: true }).click();
await tv.waitForSelector(".tvb__who", { timeout: 3000 });
log("TV zeigt wer steuert", (await tv.textContent(".tvb__who")).trim());
await tv.screenshot({ path: `${OUT}/10-tv-wer-steuert-1920.png` });

// --- 5. Steuerkreuz, OK, Wischen, Home, Zurück ------------------------------
const focusAt = () => tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim());
await phone.getByRole("button", { name: "Heute", exact: true }).click();
await sleep(350);
const f0 = await focusAt();
await phone.getByRole("button", { name: "Nach rechts" }).click();
await sleep(350);
const f1 = await focusAt();
log("Steuerkreuz rechts bewegt Auswahl am TV", `${f0} → ${f1}`);

await phone.getByRole("button", { name: "OK" }).click();
await tv.waitForFunction(
  (s) => document.querySelector(".tvb")?.getAttribute("data-stage") === s,
  f1 === "Haushalt" ? "haushalt" : f1 === "Haus" ? "haus" : f1 === "Müll" ? "muell" : "essen",
  { timeout: 3000 },
);
log("OK öffnet die ausgewählte Bühne", await tv.getAttribute(".tvb", "data-stage"));
await sleep(300);

// Wischen über die Vorschau: nach rechts wischt die Auswahl weiter.
const focusBeforeSwipe = await focusAt();
const box = await phone.locator(".tvr__preview").boundingBox();
await phone.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await phone.mouse.down();
await phone.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 4 });
await phone.mouse.up();
await sleep(450);
const focusAfterSwipe = await focusAt();
log("Wischen über Vorschau bewegt Auswahl", `${focusBeforeSwipe} → ${focusAfterSwipe}`);

await phone.getByRole("button", { name: "Home" }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "heute",
  { timeout: 3000 },
);
log("Home öffnet Heute", await tv.getAttribute(".tvb", "data-stage"));

// --- 6. Aufgabe groß am TV --------------------------------------------------
const taskBtn = phone.locator(".tvr__task").first();
const taskCount = await phone.locator(".tvr__task").count();
if (taskCount > 0) {
  const taskTitle = (await taskBtn.locator(".tvr__tasktitle").textContent()).trim();
  await taskBtn.click();
  await tv.waitForFunction(
    () => document.querySelector(".tvb")?.getAttribute("data-stage") === "aufgabe",
    { timeout: 3000 },
  );
  const shownTitle = (await tv.textContent(".tvb__scene .tvb__title")).trim();
  log("Aufgabe groß am TV", { gewählt: taskTitle, amTV: shownTitle });
  await sleep(400);
  await tv.screenshot({ path: `${OUT}/11-tv-aufgabe-1920.png` });
  await phone.getByRole("button", { name: "Zurück", exact: true }).click();
  await tv.waitForFunction(
    () => document.querySelector(".tvb")?.getAttribute("data-stage") !== "aufgabe",
    { timeout: 3000 },
  );
  log("Zurück schließt Aufgabe", await tv.getAttribute(".tvb", "data-stage"));
} else {
  log("Aufgabenliste", "keine offenen Aufgaben");
}

// --- 7. Pause/Weiter, Lautstärke, Bildschirm --------------------------------
await phone.getByRole("button", { name: "Pause", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "pause",
  { timeout: 3000 },
);
log("Pause am TV", await tv.getAttribute(".tvb", "data-stage"));
await sleep(400);
await tv.screenshot({ path: `${OUT}/12-tv-pause-1920.png` });
await phone.getByRole("button", { name: "Weiter", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") !== "pause",
  { timeout: 3000 },
);
log("Weiter am TV", await tv.getAttribute(".tvb", "data-stage"));

const volBefore = (await phone.textContent(".tvr__vol")).trim();
await phone.getByRole("button", { name: "Lauter" }).click();
await tv.waitForSelector(".tvb__vol", { timeout: 3000 });
const volHud = (await tv.textContent(".tvb__vol")).trim();
await sleep(250);
const volAfter = (await phone.textContent(".tvr__vol")).trim();
log("Lautstärke", { vorher: volBefore, hud: volHud, nachher: volAfter });
await phone.getByRole("button", { name: "Leiser" }).click();
await sleep(300);

await phone.getByRole("button", { name: "Bildschirm aus", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-screen") === "off",
  { timeout: 3000 },
);
await sleep(300);
await tv.screenshot({ path: `${OUT}/13-tv-aus-1920.png` });
const previewOff = (await phone.textContent(".tvr__ptitle")).trim();
const powerLabel = (await phone.locator(".tvr__transport > button.tvr__wide").last().textContent()).trim();
log("Bildschirm aus", { tv: "off", handyVorschau: previewOff, knopf: powerLabel });
await phone.getByRole("button", { name: "TV an", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-screen") === "on",
  { timeout: 3000 },
);
log("TV an weckt Bildschirm", await tv.getAttribute(".tvb", "data-screen"));

// --- 8. Handy 390x844: Maße, Kontrast, Scrollen -----------------------------
await sleep(500);
await phone.screenshot({ path: `${OUT}/14-handy-fernbedienung-390.png`, fullPage: true });
const phoneMetrics = await phone.evaluate(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const targets = [...document.querySelectorAll(".tvr button, .tvr a")].filter(visible);
  const heights = targets.map((el) => Math.round(el.getBoundingClientRect().height));
  const leaves = [...document.querySelectorAll(".tvr *")].filter(
    (el) => el.children.length === 0 && el.textContent.trim() && visible(el),
  );
  const fonts = leaves.map((el) => parseFloat(getComputedStyle(el).fontSize));
  const small = leaves
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 18)
    .map((el) => `${el.className || el.tagName}:${getComputedStyle(el).fontSize}`);
  return {
    ziele: targets.length,
    kleinsteHoehe: Math.min(...heights),
    unter56: targets.filter((el) => el.getBoundingClientRect().height < 56).map((el) => el.textContent.trim()),
    kleinsterText: Math.min(...fonts),
    unter18: small,
    querScroll: document.documentElement.scrollWidth > window.innerWidth,
    seitenhoehe: document.documentElement.scrollHeight,
  };
});
log("Handy 390x844 Maße", phoneMetrics);

// Quer 844x390.
await phone.setViewportSize({ width: 844, height: 390 });
await sleep(400);
await phone.screenshot({ path: `${OUT}/15-handy-quer-844x390.png`, fullPage: true });
const landscape = await phone.evaluate(() => ({
  querScroll: document.documentElement.scrollWidth > window.innerWidth,
  breite: document.documentElement.scrollWidth,
  fenster: window.innerWidth,
}));
log("Handy quer 844x390", landscape);

// --- 9. Verbindungsausfall: ruhiger Hinweis und automatisches Neuverbinden --
await phone.setViewportSize({ width: 390, height: 844 });
await sleep(300);
await nicoCtx.setOffline(true);
await phone.getByRole("button", { name: "Essen", exact: true }).click();
await phone.waitForSelector(".tvr__warn", { timeout: 4000 });
const offlineStatus = (await phone.textContent(".tvr__status")).trim();
const offlineWarn = (await phone.textContent(".tvr__warn")).trim();
log("Verbindung weg", { status: offlineStatus, hinweis: offlineWarn });
await phone.screenshot({ path: `${OUT}/16-handy-offline-390.png`, fullPage: true });
await nicoCtx.setOffline(false);
await phone.waitForSelector(".tvr__status.is-on", { timeout: 6000 });
await sleep(600);
log("Automatisch neu verbunden", (await phone.textContent(".tvr__status")).trim());

// --- 10. Gastsperre und Gast-Kopplung ---------------------------------------
// Bewohner erlaubt Gäste.
const guestSwitch = phone.getByRole("switch", { name: /Gäste dürfen steuern/ });
log("Gastschalter vorher", await guestSwitch.getAttribute("aria-checked"));
await guestSwitch.click();
await sleep(600);
log("Gastschalter nach Erlauben", await guestSwitch.getAttribute("aria-checked"));

const annaCtx = await phoneContext(annaToken);
const guest = await annaCtx.newPage();
await guest.goto(`${BASE}/fernbedienung`, { waitUntil: "load" });
await guest.waitForSelector("#tvr-code", { timeout: 8000 });
log("Gast sieht Kopplung, weil erlaubt", await guest.locator("#tvr-code").count());
// TV-Code: falls inzwischen ein neuer nötig ist, holt der TV ihn selbst.
const codeNow = (await tv.textContent(".tvb__paircode").catch(() => "")).trim() || pairCode;
await guest.fill("#tvr-code", codeNow);
await guest.getByRole("button", { name: "Koppeln" }).click();
await guest.waitForSelector(".tvr__preview", { timeout: 8000 });
// Der TV holt nach jedem Koppeln sofort einen neuen Code.
await tv.waitForFunction(
  (old) => {
    const el = document.querySelector(".tvb__paircode");
    return el && el.textContent.trim() !== old;
  },
  codeNow,
  { timeout: 8000 },
);
const codeNext = (await tv.textContent(".tvb__paircode")).trim();
log("TV zeigt nach Koppeln einen neuen Code", codeNext !== codeNow);
await guest.getByRole("button", { name: "Essen", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "essen",
  { timeout: 3000 },
);
await sleep(300);
log("Gast steuert (erlaubt)", {
  stage: await tv.getAttribute(".tvb", "data-stage"),
  wer: (await tv.textContent(".tvb__who").catch(() => "")).trim(),
});
await guest.screenshot({ path: `${OUT}/17-handy-gast-fernbedienung-390.png`, fullPage: true });

// Zweites Handy (Selina) gleichzeitig.
const selinaCtx = await phoneContext(selinaToken);
const selina = await selinaCtx.newPage();
await selina.goto(`${BASE}/fernbedienung`, { waitUntil: "load" });
await selina.waitForSelector("#tvr-code");
await selina.fill("#tvr-code", codeNext);
await selina.getByRole("button", { name: "Koppeln" }).click();
await selina.waitForSelector(".tvr__preview", { timeout: 8000 });
await selina.getByRole("button", { name: "Müll", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "muell",
  { timeout: 3000 },
);
await sleep(300);
log("Zweites Handy steuert gleichzeitig", {
  stage: await tv.getAttribute(".tvb", "data-stage"),
  wer: (await tv.textContent(".tvb__who").catch(() => "")).trim(),
});

// Bewohner sperrt Gäste.
await guestSwitch.click();
await sleep(700);
log("Gastschalter nach Sperren", await guestSwitch.getAttribute("aria-checked"));
await guest.waitForSelector("#tvr-locked", { timeout: 4000 });
log("Gast sieht Sperre", (await guest.textContent("#tvr-locked")).trim());
await guest.screenshot({ path: `${OUT}/18-handy-gast-gesperrt-390.png`, fullPage: true });
const guestCommand = await guest.evaluate(async () => {
  const res = await fetch("/api/tv/remote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: { kind: "area", area: "heute" } }),
  });
  return { status: res.status, body: await res.json() };
});
log("Gast-Befehl nach Sperre (Server)", guestCommand);

// --- 11. TV-Maße: Text >= 28 px, kein Scrollen ------------------------------
const tvMetrics = {};
for (const [label, stage] of [
  ["heute", "heute"],
  ["haushalt", "haushalt"],
  ["haus", "haus"],
  ["muell", "muell"],
  ["essen", "essen"],
  ["spiele", "spiele"],
]) {
  await phone.getByRole("button", { name: AREAS.find(([, s]) => s === stage)[0], exact: true }).click();
  await tv.waitForFunction(
    (s) => document.querySelector(".tvb")?.getAttribute("data-stage") === s,
    stage,
    { timeout: 3000 },
  );
  await sleep(650);
  tvMetrics[stage] = await tv.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const root = document.querySelector(".tvb");
    const leaves = [...root.querySelectorAll("*")].filter(
      (el) => el.children.length === 0 && el.textContent.trim() && visible(el),
    );
    const sizes = leaves.map((el) => ({ text: el.textContent.trim().slice(0, 30), size: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10 }));
    const small = sizes.filter((s) => s.size < 28);
    return {
      kleinsterText: Math.min(...sizes.map((s) => s.size)),
      unter28: small.slice(0, 6),
      scrollX: document.documentElement.scrollWidth > window.innerWidth,
      scrollY: document.documentElement.scrollHeight > window.innerHeight,
      sceneOverflow: root.querySelector(".tvb__scene")?.scrollHeight > root.querySelector(".tvb__scene")?.clientHeight + 1,
    };
  });
}
log("TV 1920x1080 Maße je Bereich", tvMetrics);

// TV 1280x720 für Heute und Spiele.
await phone.getByRole("button", { name: "Heute", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "heute",
  { timeout: 3000 },
);
await tv.setViewportSize({ width: 1280, height: 720 });
await sleep(700);
await tv.screenshot({ path: `${OUT}/19-tv-heute-1280x720.png` });
await phone.getByRole("button", { name: "Spiele", exact: true }).click();
await tv.waitForFunction(
  () => document.querySelector(".tvb")?.getAttribute("data-stage") === "spiele",
  { timeout: 3000 },
);
await sleep(800);
await tv.screenshot({ path: `${OUT}/20-tv-spiele-1280x720.png` });
log("Dock im 1280-Bild", await tv.evaluate(() => {
  const d = document.querySelector(".tvb__dock");
  const h = document.querySelector(".tvb__hint");
  const p = document.querySelector(".tvb__pair");
  if (!d) return null;
  const dr = d.getBoundingClientRect();
  const hr = h?.getBoundingClientRect();
  const pr = p?.getBoundingClientRect();
  const overlaps = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  return {
    hoehe: Math.round(dr.height),
    zeilen: d.children.length,
    ueberlapptHinweis: hr ? overlaps(hr, dr) : false,
    ueberlapptCode: pr ? overlaps(pr, dr) : false,
    breite: Math.round(dr.width),
  };
}));
log("TV 1280x720 Scrollen", await tv.evaluate(() => ({
  scrollY: document.documentElement.scrollHeight > window.innerHeight,
  sceneOverflow: (() => {
    const s = document.querySelector(".tvb__scene");
    return s ? s.scrollHeight > s.clientHeight + 1 : false;
  })(),
})));

log("TV pageerror", tvErrors);

const summary = { latencies, results };
await import("node:fs").then((fs) => fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(summary, null, 2)));
await browser.close();
await prisma.$disconnect();
