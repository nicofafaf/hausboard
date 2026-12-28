#!/usr/bin/env node
/**
 * Fehler- und Leerzustände am Handy (Koppeln und Fernbedienung).
 *
 * Geprüft mit echter Kopplung und echtem Server:
 *  1. Falscher Code: klarer Text, „Neuen Code eingeben“ (≥ 44 px) leert das Feld.
 *  2. Netz weg mitten im Tippen: „Keine Verbindung“, „Nochmal versuchen“ und
 *     „Zur Startseite“ (≥ 44 px); nach Rückkehr des Netzes klappt der Versuch.
 *  3. TV aus: Die Fernbedienung zeigt „TV nicht verbunden.“ mit „Neu verbinden“
 *     (≥ 44 px); die Fernbedienung ohne Kopplung zeigt „Code eingeben“ (≥ 44 px).
 *  4. Code abgelaufen: Der TV-Code verfällt nach 2 Minuten ohne Lebenszeichen
 *     (CONNECT_LIVE_TTL_MS). Das Handy zeigt „Der Code ist abgelaufen …“ mit
 *     „Neuen Code eingeben“ und „Zur Startseite“ (jeweils ≥ 44 px).
 *  5. TV holt keinen Code: /tv/koppeln zeigt „Keine Verbindung.“ bzw.
 *     „Kein Code verfügbar.“ mit „Erneut versuchen“ (28 px/56 px am TV).
 *  6. Netz weg beim Steuern: „Verbindung weg. Neuer Versuch läuft automatisch.“
 *     mit „Neu verbinden“ (≥ 44 px), danach automatische Rückkehr.
 *
 * Jeder Fehlerzustand wird auf 390×844 gemessen: Text ≥ 16 px, Ziele ≥ 44 px,
 * kein waagerechtes Scrollen, kein Blau, keine Emojis, Weg zurück sichtbar.
 *
 * Aufruf: node scripts/handy-fehlwege-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "handy-fehlwege");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(fn, timeoutMs = 8000, stepMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

const kit = await startTvCheck({
  stateSpecs: { AUTH_STATE: "admin", TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-webgl",
    "--disable-webgl2",
    "--disable-gpu",
    "--disable-software-rasterizer",
  ],
  env: {
    ...process.env,
    LD_LIBRARY_PATH:
      process.env.LD_LIBRARY_PATH ||
      "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts",
  },
});

const stateFor = (file) => (file && fs.existsSync(file) ? file : undefined);

async function newPage(width, height, state) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    storageState: stateFor(state),
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 180)));
  return { ctx, page, pageErrors };
}

// Messung eines Seitenzustands (Handy: 16/44, TV: 28/56).
async function measure(page, { rootSel = "main", isTv = false } = {}) {
  return page.evaluate(
    ({ rootSel, isTv }) => {
      const root = document.querySelector(rootSel) || document.body;
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return (
          r.width > 1 &&
          r.height > 1 &&
          cs.display !== "none" &&
          cs.visibility !== "hidden" &&
          Number(cs.opacity) > 0 &&
          r.bottom > 0 &&
          r.top < innerHeight
        );
      };
      const fonts = [];
      const seen = new Set();
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = (node.textContent || "").trim();
        if (!text) continue;
        const el = node.parentElement;
        if (!el || seen.has(el) || el.closest(".tvlive") || !visible(el)) continue;
        seen.add(el);
        fonts.push({ text: text.slice(0, 30), size: parseFloat(getComputedStyle(el).fontSize) });
      }
      const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
      const targets = [...root.querySelectorAll("a[href], button, [role='button'], input")]
        .filter(visible)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 30),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        });
      const minSize = isTv ? 56 : 44;
      const small = targets.filter((t) => t.w < minSize || t.h < minSize);
      const blue = [];
      for (const el of [root, ...root.querySelectorAll("*")]) {
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor"]) {
          const m = String(cs[prop]).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          if (m) {
            const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
            if (b > 120 && b > r + 40 && b > g + 20) {
              blue.push({ cls: String(el.className || el.tagName).slice(0, 26), prop, value: cs[prop] });
              break;
            }
          }
        }
        if (blue.length >= 3) break;
      }
      const running = document.getAnimations().filter((a) => a.playState === "running").length;
      return {
        minFont,
        minFontText: fonts.find((f) => f.size === minFont)?.text || "",
        targets: targets.length,
        minTarget: targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 }),
        small,
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
        innerW: innerWidth,
        innerH: innerHeight,
        blue,
        hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.textContent || ""),
        running,
      };
    },
    { rootSel, isTv },
  );
}

function layoutOk(data, isTv) {
  const minFont = isTv ? 28 : 16;
  const minTarget = isTv ? 56 : 44;
  const w = isTv ? data.innerW : 390;
  return (
    data.scrollW <= w &&
    data.minFont >= minFont &&
    data.minTarget.w >= minTarget &&
    data.minTarget.h >= minTarget &&
    data.small.length === 0 &&
    data.blue.length === 0 &&
    data.hasEmoji === false &&
    data.running === 0 &&
    (!isTv || data.scrollH <= data.innerH)
  );
}

const phoneA = { width: 390, height: 844, state: kit.states.AUTH_STATE };

// ---------------------------------------------------------------- 5. TV-Gate --
for (const [kind, slug, expected] of [
  ["offline", "tv-koppeln-offline", "Keine Verbindung."],
  ["no-code", "tv-koppeln-kein-code", "Kein Code verfügbar."],
]) {
  const { ctx, page, pageErrors } = await newPage(1280, 720, kit.states.TV_STATE);
  const handler = (route) => {
    if (kind === "offline") return route.abort();
    return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "kein Code" }) });
  };
  await ctx.route("**/api/connect/issue", handler);
  await page.goto(`${kit.base}/tv/koppeln`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvpair__state", { timeout: 8000 });
  await sleep(300);
  const text = (await page.locator(".tvpair__state").innerText()).replace(/\s+/g, " ").trim();
  const data = await measure(page, { rootSel: "main.tvpair", isTv: true });
  await page.screenshot({ path: path.join(OUT, `${slug}-1280x720.png`) });
  metrics[slug] = { text, data };
  check(
    `Wenn der TV beim Koppeln ${kind === "offline" ? "kein Netz hat" : "keinen Code bekommt"}, dann zeigt /tv/koppeln „${expected}“ mit „Erneut versuchen“ (28 px/56 px, kein Scrollen, Weg zurück 56 px).`,
    text.includes(expected) &&
      text.includes("Erneut versuchen") &&
      layoutOk(data, true) &&
      pageErrors.length === 0,
    { text, ...data, pageErrors },
  );
  await ctx.close();
}

// ------------------------------------- echte Kopplung mit falschem Code ------
const tvCtx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  storageState: stateFor(kit.states.TV_STATE),
  reducedMotion: "reduce",
});
const tv = await tvCtx.newPage();
const tvErrors = [];
tv.on("pageerror", (e) => tvErrors.push(String(e).slice(0, 180)));
await tv.goto(`${kit.base}/tv/koppeln`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector("[data-tv-connect-code]", { timeout: 10000 });
const realCode = ((await tv.locator("[data-tv-connect-code]").innerText()) || "").replace(/\D/g, "");
const tvGateData = await measure(tv, { rootSel: "main.tvpair", isTv: true });
check(
  "Wenn /tv/koppeln am TV einen Code zeigt, dann steht er mit 28 px/56 px, Kontrast und ohne Scrollen da.",
  /^\d{4}$/.test(realCode) && layoutOk(tvGateData, true) && tvErrors.length === 0,
  { code: realCode, ...tvGateData, tvErrors },
);

const A = await newPage(phoneA.width, phoneA.height, phoneA.state);
const phone = A.page;
const phoneErrors = A.pageErrors;
await phone.goto(`${kit.base}/fernbedienung`, { waitUntil: "domcontentloaded" });
await phone.waitForSelector(".koppel__input");
await sleep(400);
const startData = await measure(phone);
const startBack = await phone.evaluate(() => {
  const link = document.querySelector(".koppel__link");
  const r = link?.getBoundingClientRect();
  return link ? { text: (link.textContent || "").trim(), href: link.getAttribute("href"), h: Math.round(r.height), w: Math.round(r.width) } : null;
});
metrics.start = { data: startData, back: startBack };
check(
  "Wenn /fernbedienung am Handy öffnet, dann steht „Zur Startseite“ als Weg zurück immer sichtbar da (≥ 44 px) und die Seite scrollt nicht waagerecht.",
  layoutOk(startData, false) && startBack?.text === "Zur Startseite" && startBack.href === "/" && startBack.h >= 44 && startBack.w >= 44,
  metrics.start,
);

// 1. falscher Code (eine Ziffernfolge, die sicher nicht der aktive Code ist)
const wrongCode = realCode === "0000" ? "1111" : "0000";
await phone.fill(".koppel__input", wrongCode);
await phone.waitForSelector("[data-koppel-reenter]", { timeout: 8000 });
await sleep(250);
const wrong = await phone.evaluate(() => {
  const err = document.querySelector(".koppel__error");
  const re = document.querySelector("[data-koppel-reenter]");
  const back = document.querySelector(".koppel__link");
  const box = (el) => (el ? { text: (el.textContent || "").trim(), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null);
  return { error: err?.textContent?.trim() ?? "", reenter: box(re), back: box(back) };
});
const wrongData = await measure(phone);
await phone.screenshot({ path: path.join(OUT, "falscher-code-390x844.png") });
metrics.falscherCode = { code: wrongCode, ui: wrong, data: wrongData };
check(
  "Wenn am Handy ein falscher Code eingegeben wird, dann erscheint „Der Code passt nicht. Prüfe den Code am TV.“ mit „Neuen Code eingeben“ und „Zur Startseite“ (jeweils ≥ 44 px) in ruhigem Layout.",
  wrong.error === "Der Code passt nicht. Prüfe den Code am TV." &&
    wrong.reenter?.text === "Neuen Code eingeben" &&
    wrong.reenter.h >= 44 &&
    wrong.back?.text === "Zur Startseite" &&
    wrong.back.h >= 44 &&
    layoutOk(wrongData, false),
  metrics.falscherCode,
);
await phone.click("[data-koppel-reenter]");
await sleep(250);
const cleared = await phone.evaluate(() => ({
  value: document.querySelector(".koppel__input")?.value ?? "",
  error: Boolean(document.querySelector(".koppel__error")),
}));
check(
  "Wenn „Neuen Code eingeben“ gedrückt wird, dann ist das Feld leer und der Hinweis weg.",
  cleared.value === "" && cleared.error === false,
  cleared,
);

// 2. Netz weg mitten im Tippen
let failing = true;
const redeemHandler = (route) => (failing ? route.abort() : route.continue());
await A.ctx.route("**/api/connect/redeem", redeemHandler);
await phone.fill(".koppel__input", realCode);
await phone.waitForSelector("[data-koppel-retry]", { timeout: 8000 });
await sleep(250);
const offline = await phone.evaluate(() => {
  const err = document.querySelector(".koppel__error");
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent || "").trim(), h: Math.round(r.height), w: Math.round(r.width) };
  };
  return {
    error: err?.textContent?.trim() ?? "",
    retry: box("[data-koppel-retry]"),
    reenter: box("[data-koppel-reenter]"),
    back: box(".koppel__link"),
  };
});
const offlineData = await measure(phone);
await phone.screenshot({ path: path.join(OUT, "netz-weg-390x844.png") });
metrics.netzWeg = { ui: offline, data: offlineData };
check(
  "Wenn das Netz beim Verbinden wegfällt, dann erscheint „Keine Verbindung. Prüfe dein Netz und versuche es erneut.“ mit „Nochmal versuchen“, „Code neu eingeben“ und „Zur Startseite“ (jeweils ≥ 44 px).",
  offline.error === "Keine Verbindung. Prüfe dein Netz und versuche es erneut." &&
    offline.retry?.text === "Nochmal versuchen" &&
    offline.retry.h >= 44 &&
    offline.reenter?.text === "Code neu eingeben" &&
    offline.reenter.h >= 44 &&
    offline.back?.text === "Zur Startseite" &&
    offline.back.h >= 44 &&
    layoutOk(offlineData, false),
  metrics.netzWeg,
);
failing = false;
await A.ctx.unroute("**/api/connect/redeem", redeemHandler);
await phone.click("[data-koppel-retry]");
const landed = await waitFor(async () => new URL(phone.url()).pathname === "/fernbedienung/steuern", 10000, 150);
await phone.waitForSelector("[data-tvrc]", { timeout: 8000 }).catch(() => undefined);
const boundAt = Date.now();
metrics.netzWeg.wiederDa = { landed, url: new URL(phone.url()).pathname, remote: (await phone.locator("[data-tvrc]").count()) > 0 };
check(
  "Wenn das Netz zurück ist und „Nochmal versuchen“ gedrückt wird, dann verbindet das Handy und landet auf /fernbedienung/steuern.",
  landed && metrics.netzWeg.wiederDa.remote,
  metrics.netzWeg.wiederDa,
);

// Der TV merkt die Bindung und verlässt /tv/koppeln. Damit die Fernbedienung
// „online“ meldet, steht der TV danach auf der Bühne (/tv/buehne meldet
// Präsenz). Erst dann lässt sich „Verbindung weg“ von „TV nicht verbunden“
// unterscheiden.
await waitFor(async () => new URL(tv.url()).pathname !== "/tv/koppeln", 8000, 200).catch(() => undefined);
const tvAfterBind = new URL(tv.url()).pathname;
await tv.goto(`${kit.base}/tv/buehne`, { waitUntil: "domcontentloaded" });
await sleep(800);
const onlineSeen = await waitFor(async () => (await phone.locator("[data-tvrc-lost]").count()) === 0, 10000, 150);
metrics.steuernOnline = { onlineSeen };

// 6. Netz weg beim Steuern (Abfrage der Fernbedienung scheitert)
let pollFailing = true;
const pollHandler = (route) => {
  if (route.request().method() === "GET" && route.request().url().includes("/api/tv/remote")) return route.abort();
  return route.continue();
};
await A.ctx.route("**/api/tv/remote**", pollHandler);
const lostSeen = await waitFor(async () => (await phone.locator("[data-tvrc-lost]").count()) > 0, 8000, 100);
const lostUi = await phone.evaluate(() => {
  const root = document.querySelector("[data-tvrc-lost]");
  const btn = document.querySelector("[data-tvrc-reconnect]");
  const r = btn?.getBoundingClientRect();
  return {
    text: (root?.innerText || "").replace(/\s+/g, " ").trim(),
    button: btn ? { text: (btn.textContent || "").trim(), h: Math.round(r.height), w: Math.round(r.width) } : null,
    connection: document.querySelector("[data-tvrc]")?.getAttribute("data-tvrc-connection") ?? null,
  };
});
const lostData = await measure(phone);
await phone.screenshot({ path: path.join(OUT, "steuern-netz-weg-390x844.png") });
pollFailing = false;
await A.ctx.unroute("**/api/tv/remote**", pollHandler);
const backSeen = await waitFor(async () => (await phone.locator("[data-tvrc-lost]").count()) === 0, 8000, 100);
metrics.steuernNetzWeg = { tvAfterBind, onlineSeen, lostSeen, ui: lostUi, data: lostData, wiederDa: backSeen };
check(
  "Wenn beim Steuern die Abfrage scheitert, dann zeigt die Fernbedienung „Verbindung weg. Neuer Versuch läuft automatisch.“ mit „Neu verbinden“ (≥ 44 px) und erholt sich danach von selbst.",
  onlineSeen &&
    lostSeen &&
    lostUi.connection === "lost" &&
    lostUi.text.includes("Verbindung weg. Neuer Versuch läuft automatisch.") &&
    lostUi.button?.text === "Neu verbinden" &&
    lostUi.button.h >= 44 &&
    lostUi.button.w >= 44 &&
    layoutOk(lostData, false) &&
    backSeen,
  metrics.steuernNetzWeg,
);

// 3a. Fernbedienung ohne Kopplung: „Code eingeben“ als Weg zurück
const D = await newPage(390, 844, kit.states.AUTH_STATE);
await D.page.goto(`${kit.base}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
await D.page.waitForSelector("main.tvrc");
await sleep(300);
const unpairedUi = await D.page.evaluate(() => {
  const link = document.querySelector("a.tvrc__open");
  const r = link?.getBoundingClientRect();
  return {
    text: (document.querySelector("main.tvrc")?.innerText || "").replace(/\s+/g, " ").trim(),
    link: link ? { text: (link.textContent || "").trim(), href: link.getAttribute("href"), h: Math.round(r.height), w: Math.round(r.width) } : null,
  };
});
const unpairedData = await measure(D.page);
metrics.ohneKopplung = { ui: unpairedUi, data: unpairedData };
check(
  "Wenn ein Handy ohne Kopplung /fernbedienung/steuern öffnet, dann steht „Code eingeben“ als Weg zurück sichtbar da (≥ 44 px).",
  unpairedUi.text.includes("Mit dem TV verbinden") &&
    unpairedUi.link?.text === "Code eingeben" &&
    unpairedUi.link.href === "/fernbedienung" &&
    unpairedUi.link.h >= 44 &&
    layoutOk(unpairedData, false),
  metrics.ohneKopplung,
);
await D.ctx.close();

// 3b. TV aus: nach dem Schließen des TV verfällt „online“ (60 s).
// Die Bühne meldet zuletzt Präsenz; zwischen Bindung und Ablauf liegt die
// Wartezeit von TV_ONLINE_MS = 60 s.
await tvCtx.close();
const tvGoneStart = Date.now();
const goneSeen = await waitFor(async () => {
  const text = await phone.locator("[data-tvrc-lost]").innerText().catch(() => "");
  return text.includes("TV nicht verbunden.");
}, 72000, 1000);
const goneWaitMs = Date.now() - tvGoneStart;
const goneUi = await phone.evaluate(() => {
  const root = document.querySelector("[data-tvrc-lost]");
  const btn = document.querySelector("[data-tvrc-reconnect]");
  const r = btn?.getBoundingClientRect();
  return {
    text: (root?.innerText || "").replace(/\s+/g, " ").trim(),
    button: btn ? { text: (btn.textContent || "").trim(), h: Math.round(r.height), w: Math.round(r.width) } : null,
  };
});
const goneData = await measure(phone);
await phone.screenshot({ path: path.join(OUT, "tv-aus-390x844.png") });
metrics.tvAus = { tvAfterBind, goneSeen, waitMs: goneWaitMs, ui: goneUi, data: goneData };
check(
  "Wenn der TV aus ist, dann zeigt die Fernbedienung „TV nicht verbunden.“ mit „Neu verbinden“ (≥ 44 px) in ruhigem Layout.",
  tvAfterBind === "/tv" &&
    goneSeen &&
    goneUi.text.includes("TV nicht verbunden.") &&
    goneUi.button?.text === "Neu verbinden" &&
    goneUi.button.h >= 44 &&
    goneUi.button.w >= 44 &&
    layoutOk(goneData, false),
  metrics.tvAus,
);

// 4. Code abgelaufen: CONNECT_LIVE_TTL_MS = 120 s ohne Lebenszeichen.
const expireAt = boundAt + 125000;
if (Date.now() < expireAt) await sleep(expireAt - Date.now());
const B = await newPage(390, 844, kit.states.AUTH_STATE);
const phoneB = B.page;
await phoneB.goto(`${kit.base}/fernbedienung?code=${realCode}`, { waitUntil: "domcontentloaded" });
await phoneB.waitForSelector("[data-koppel-reenter]", { timeout: 9000 });
await sleep(250);
const expired = await phoneB.evaluate(() => {
  const err = document.querySelector(".koppel__error");
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent || "").trim(), h: Math.round(r.height), w: Math.round(r.width) };
  };
  return { error: err?.textContent?.trim() ?? "", reenter: box("[data-koppel-reenter]"), back: box(".koppel__link") };
});
const expiredData = await measure(phoneB);
await phoneB.screenshot({ path: path.join(OUT, "code-abgelaufen-390x844.png") });
metrics.abgelaufen = { code: realCode, wartezeitMs: Date.now() - boundAt, ui: expired, data: expiredData };
check(
  "Wenn der Code am TV abgelaufen ist, dann zeigt das Handy „Der Code ist abgelaufen. Der TV zeigt jetzt einen neuen Code.“ mit „Neuen Code eingeben“ und „Zur Startseite“ (jeweils ≥ 44 px).",
  expired.error === "Der Code ist abgelaufen. Der TV zeigt jetzt einen neuen Code." &&
    expired.reenter?.text === "Neuen Code eingeben" &&
    expired.reenter.h >= 44 &&
    expired.back?.text === "Zur Startseite" &&
    expired.back.h >= 44 &&
    layoutOk(expiredData, false),
  metrics.abgelaufen,
);
await phoneB.click("[data-koppel-reenter]");
await sleep(250);
const expiredCleared = await phoneB.evaluate(() => ({
  value: document.querySelector(".koppel__input")?.value ?? "",
  error: Boolean(document.querySelector(".koppel__error")),
}));
check(
  "Wenn nach dem abgelaufenen Code „Neuen Code eingeben“ gedrückt wird, dann ist das Feld leer und der Hinweis weg.",
  expiredCleared.value === "" && expiredCleared.error === false,
  expiredCleared,
);

check(
  "Wenn der ganze Prüflauf durchläuft, dann gibt es auf dem Handy keine Seitefehler.",
  [...phoneErrors, ...B.pageErrors, ...D.pageErrors].length === 0,
  { pageErrors: [...phoneErrors, ...B.pageErrors, ...D.pageErrors] },
);

await B.ctx.close();
await A.ctx.close();
await browser.close();

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "handy-fehlwege-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
