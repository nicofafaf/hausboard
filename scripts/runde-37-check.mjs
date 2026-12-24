#!/usr/bin/env node
/**
 * Runde 37 – Welle 7: Sprache, Barrierefreiheit und Tempo.
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   TV_STATE=tmp/r32-tv-state.json node scripts/runde-37-check.mjs
 *
 * Prüft:
 *   1. Textkatalog: alle geänderten Texte sind alt entfernt und neu vorhanden;
 *      keine doppelten Hinweise auf den vier sichtbaren Flächen.
 *   2. Tastatur ohne Maus: Reihenfolge, sichtbarer Fokus, Namen für Bedienelemente
 *      und Symbole, Escape führt zurück; aria-live für Punkte, TV-Status, Kopplung.
 *   3. Kontrast aus berechneten Farben inklusive Verläufen: Text >= 4,5:1,
 *      große Schrift >= 3:1.
 *   4. Tempo vorher/nachher (3 Läufe, Median): TTFB, DCL, LCP, FCP, Load.
 *      Start: die zwei Zeilen stehen vor dem 3D-Haus, 3D lädt nach dem Load.
 *   5. Screenshots nachher für Start, /fernbedienung, /familieparty/brett
 *      (390x844) und /tv (1920x1080) in screenshots/runde-37/.
 *
 * Schreibt screenshots/runde-37/messung.json und die vier nachher-PNGs.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-37";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const WELCOME_KEY = "hausboard.welcome.seen.v1";
const BEFORE = {
  start: { ttfb: 12, fcp: 152, dcl: 89, lcp: 208, load: 176, js: 376412, css: 80895, total: 552187, resourceCount: 45 },
  fernbedienung: { ttfb: 15, fcp: 124, dcl: 100, lcp: 124, load: 152, js: 149930, css: 79140, total: 322814, resourceCount: 31 },
};

/* ---------- 1. Textkatalog ---------------------------------------------- */

const TEXT_CHANGES = [
  ["lib/tv/pairing.ts", "Tippe alle fünf Ziffern ein.", "Der Code hat fünf Ziffern. Tippe alle ein."],
  ["lib/tv/pairing.ts", "Der Code passt nicht. Nochmal?", "Der Code passt nicht. Tippe ihn neu ein."],
  ["lib/tv/pairing.ts", "Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.", "Der Code ist abgelaufen – tippe den neuen ein, sobald er am TV steht."],
  ["lib/tv/pairing.ts", "Am TV ist gerade kein Code. Frag jemanden am Fernseher oder warte einen Moment.", "Am TV steht kein Code. Öffne die Kopplung am Fernseher."],
  ["lib/tv/pairing.ts", "Keine Verbindung. Prüfe dein Netz und versuche es nochmal.", "Keine Verbindung. Prüfe dein Netz und versuche es erneut."],
  ["lib/tv/pairing.ts", "Gäste dürfen den TV gerade nicht steuern. Ein Bewohner kann es erlauben.", "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben."],
  ["lib/tv/pairing.ts", "Öffne am Fernseher die Kopplung oder warte einen Moment.", "Öffne am Fernseher die Kopplung."],
  ["lib/tv/pairing.ts", "Das Handy ist mit dem Fernseher gekoppelt.", "Der TV ist schon gekoppelt – öffne die Fernbedienung auf dem gekoppelten Handy."],
  ["lib/login/messages.ts", "Der Code passt nicht. Nochmal?", "Der Code passt nicht. Gib ihn neu ein."],
  ["lib/login/messages.ts", "Zu viele Versuche. warte bitte einen kurzen Moment.", "Zu viele Versuche. Warte kurz und versuche es erneut."],
  ["lib/login/messages.ts", "Du bist abgemeldet. Bis gleich.", "Du bist abgemeldet. Melde dich neu an."],
  ["lib/login/messages.ts", "Keine Verbindung. Prüfe dein Netz und versuche es nochmal.", "Keine Verbindung. Prüfe dein Netz und versuche es erneut."],
  ["lib/login/messages.ts", "Das hat gerade nicht geklappt. Versuche es nochmal.", "Das hat nicht geklappt. Versuche es erneut."],
  ["lib/onboarding/profile.ts", "Bitte gib deinen Namen ein.", "Der Name fehlt. Gib einen Namen ein."],
  ["app/spiele/beitreten/page.tsx", '<p className="eyebrow">Spiele</p>', '<p className="eyebrow">Beitritt</p>'],
  ["app/spiele/beitreten/page.tsx", "Prüfe die sechs Ziffern am TV und versuche es nochmal.", "Der Code gehört zu keiner Runde. Prüfe die sechs Ziffern am TV und tippe sie neu ein."],
  ["app/spiele/beitreten/page.tsx", "Der Code braucht sechs Ziffern. Gib alle Ziffern vom TV ein.", "Der Code hat noch nicht alle sechs Ziffern. Ergänze die fehlenden vom TV."],
  ["app/spiele/beitreten/page.tsx", "Starte im Spiele-Hub eine neue Runde oder gib einen neuen Code ein.", "Öffne im Spiele-Hub eine neue Runde oder tippe einen anderen Code ein."],
  ["app/spiele/beitreten/page.tsx", "Frag am TV nach einer neuen Runde.", "Öffne am TV eine neue Runde und tritt mit dem neuen Code bei."],
  ["app/spiele/beitreten/page.tsx", "Du kannst erst in der nächsten Lobby mitspielen.", "Tritt in der nächsten Lobby bei."],
  ["app/spiele/beitreten/page.tsx", "action={<PrimaerKnopf href=\"/spiele/beitreten\">Nochmal</PrimaerKnopf>}", "action={<PrimaerKnopf href=\"/spiele/beitreten\">Neuen Code eingeben</PrimaerKnopf>}"],
  ["components/ui/CodeEntry.tsx", "Face ID bietet dieser Browser nicht an. Bitte den PIN nutzen.", "Face ID ist hier nicht verfügbar. Nutze den PIN."],
  ["components/ui/CodeEntry.tsx", "Face ID hat nicht geklappt. Bitte den PIN nutzen.", "Face ID hat nicht geklappt. Nutze den PIN."],
  ["components/ui/CodeEntry.tsx", "Face ID ist hier nicht verfügbar. Bitte den PIN nutzen.", "Face ID wurde abgebrochen. Nutze den PIN."],
  ["components/spiele/MemoryGame.tsx", "Kein Paar – noch einmal.", "Kein Paar. Wähle zwei neue Karten."],
  ["components/spiele/MemoryGame.tsx", "Keine Punkte, kein Eintrag im Verlauf.", "In ${moves} Zügen gelöst."],
  ["components/spiele/MemoryGame.tsx", "Karten werden gemischt …", "Karten werden gemischt"],
  ["components/spiele/MemoryGame.tsx", "Memory für zwischendurch: keine Punkte, kein Eintrag im Verlauf, nichts wird gespeichert.", "Wähle zwei Karten und finde Paare. Es gibt keine Punkte und keinen Eintrag im Verlauf."],
  ["components/haushalt/HouseBoard.tsx", "Die Aufgabe wurde nicht gespeichert. Bitte noch einmal versuchen.", "Die Aufgabe wurde nicht gespeichert. Versuche es erneut."],
  ["components/kisten/KistenTeile.tsx", "Die Einkaufsliste wurde nicht ergänzt. Bitte noch einmal.", "Die Einkaufsliste wurde nicht ergänzt. Versuche es erneut."],
  ["components/kisten/KistenStaffelPhone.tsx", "Der Zug wurde nicht gespeichert. Bitte noch einmal.", "Der Zug wurde nicht gespeichert. Versuche es erneut."],
  ["components/kisten/KistenStaffelTv.tsx", "Der Zug wurde nicht gespeichert. Bitte noch einmal.", "Der Zug wurde nicht gespeichert. Versuche es erneut."],
  ["components/zug/WochenzugPhone.tsx", "Das hat nicht geklappt. Bitte noch einmal.", "Das hat nicht geklappt. Versuche es erneut."],
  ["components/zug/WochenzugPhone.tsx", "Keine Verbindung. Bitte gleich noch einmal.", "Keine Verbindung. Versuche es gleich erneut."],
  ["components/zug/TvZug.tsx", "Das hat nicht geklappt. Bitte noch einmal.", "Das hat nicht geklappt. Versuche es erneut."],
  ["components/zug/TvZug.tsx", "Keine Verbindung. Bitte noch einmal.", "Keine Verbindung. Versuche es erneut."],
  ["components/auth/OnboardingFlow.tsx", "Bitte gib deinen Namen ein.", "Der Name fehlt. Gib einen Namen ein."],
  ["components/auth/OnboardingFlow.tsx", "Einen Moment …", "Wird gespeichert"],
  ["components/ui/PushToggle.tsx", "Einen Moment …", "Wird geprüft"],
  ["components/ui/OfflineGate.tsx", "Immer noch offline. Prüfe WLAN oder mobile Daten – danach geht es hier weiter.", "Immer noch offline. Prüfe WLAN oder mobile Daten und versuche es erneut."],
  ["components/ui/OfflineGate.tsx", "Die App erreicht den Server gerade nicht. Prüfe dein Netz; sobald die Verbindung da ist, geht es weiter.", "Die App erreicht den Server nicht. Prüfe dein Netz und versuche es erneut."],
  ["components/ui/OfflineGate.tsx", "Nochmal", "Erneut versuchen"],
  ["components/essen/BudgetPhone.tsx", "Noch keine Ausgabe eingetragen.", "Noch keine Ausgabe eingetragen. Trage die erste oben ein."],
  ["components/tv/TvUebersicht.tsx", "Noch keine Partie gespielt.", "Noch keine Partie gespielt. Starte eine am Handy."],
  ["components/tv/TvUebersicht.tsx", "Noch keine Personen eingetragen.", "Noch keine Personen eingetragen. Lege sie am Handy an."],
  ["components/tv/SonntagTv.tsx", "Noch keine Ausgabe eingetragen – die Zahlen bleiben ehrlich 0.", "Noch keine Ausgabe eingetragen. Trage sie am Handy ein."],
  ["app/sonntag/page.tsx", "Noch keine Ausgabe eingetragen. Die Zahlen bleiben ehrlich 0.", "Noch keine Ausgabe eingetragen. Trage die erste am Handy ein."],
  ["app/sonntag/page.tsx", "Noch kein Wochenbudget gesetzt. Ohne Budget bleibt „gespart“ ehrlich 0.", "Noch kein Wochenbudget gesetzt. Trage es unten ein, dann rechnet die Karte."],
  ["app/(shell)/woche/page.tsx", "Diese Woche ist noch nichts erledigt.", "Diese Woche ist noch nichts erledigt. Erledige eine Aufgabe, dann erscheinen hier Punkte."],
  ["app/(shell)/zuruecksetzen/page.tsx", "Bitte genau ZURÜCKSETZEN eintippen.", "Tippe ZURÜCKSETZEN ein, um alles zu löschen."],
  ["app/(shell)/tage/page.tsx", "Bitte Datum und Titel prüfen.", "Datum oder Titel fehlt. Prüfe beide Angaben."],
  ["app/essen/kisten/[box]/page.tsx", "Bitte Zeit oder Reste ändern.", "Ändere Zeit oder Reste."],
  ["components/tv/TvRemote.tsx", "Das hat nicht geklappt. Bitte noch einmal.", "Das hat nicht geklappt. Versuche es erneut."],
  ["components/tv/TvRemote.tsx", "Gäste dürfen den TV gerade nicht steuern. Ein Bewohner kann die Steuerung für Gäste in", "Der TV ist für Gäste gesperrt. Ein Bewohner kann die Steuerung freigeben."],
  ["app/tv/familieparty/page.tsx", "Die Runde läuft. Öffnet die Bühne auf diesem Fernseher.", "Die Runde läuft. Öffne die Bühne auf diesem Fernseher."],
  ["app/tv/familieparty/page.tsx", "Öffnet FamilieParty auf dem Handy. Die Runde erscheint hier, sobald sie läuft.", "Öffne FamilieParty am Handy. Die Runde erscheint hier, sobald sie läuft."],
  ["components/tv/TvGate.tsx", "Der Fernseher erreicht den Server gerade nicht. Prüfe das Netz und versuche es nochmal.", "Der Fernseher erreicht den Server nicht. Prüfe das Netz und versuche es erneut."],
  ["components/tv/TvGate.tsx", "Der Fernseher konnte gerade keinen Code erzeugen. Versuche es nochmal.", "Der Fernseher konnte keinen Code erzeugen. Versuche es erneut."],
  ["components/tv/TvGate.tsx", "Code wird geladen …", "Code wird geladen"],
  ["components/tv/TvPairPage.tsx", "Der Fernseher erreicht den Server gerade nicht. Prüfe das Netz des Fernsehers und versuche es noch einmal.", "Der Fernseher erreicht den Server nicht. Prüfe das Netz des Fernsehers und versuche es erneut."],
  ["components/tv/TvPairPage.tsx", "Der Fernseher konnte gerade keinen Code erzeugen. Versuche es noch einmal.", "Der Fernseher konnte keinen Code erzeugen. Versuche es erneut."],
  ["components/tv/TvPairPage.tsx", "Code wird geladen …", "Code wird geladen"],
  ["components/tv/TvPairPage.tsx", "Nochmal", "Erneut versuchen"],
  ["components/brand/BrandLoader.tsx", "Bild wird geladen …", "Bild wird geladen"],
  ["components/brand/BrandLoader.tsx", "Einen Moment …", "Wird geladen"],
  ["app/tv/loading.tsx", "Bild wird geladen …", "Bild wird geladen"],
  ["components/haus3d/Haus3dPhone.tsx", "Haus 3D wird geladen …", "Haus 3D wird geladen"],
  ["components/auth/LoginFlow.tsx", "Einen Moment …", "Wird geöffnet"],
  ["app/api/passkeys/verify/register/route.ts", "Die Anfrage ist abgelaufen. Bitte neu starten.", "Die Anfrage ist abgelaufen. Starte sie neu."],
  ["app/api/passkeys/verify/login/route.ts", "Die Anfrage ist abgelaufen. Bitte neu starten.", "Die Anfrage ist abgelaufen. Starte sie neu."],
];

function checkTexts() {
  const fileCache = new Map();
  const read = (file) => {
    if (!fileCache.has(file)) fileCache.set(file, fs.readFileSync(file, "utf8"));
    return fileCache.get(file);
  };
  const failed = [];
  for (const [file, oldText, newText] of TEXT_CHANGES) {
    const src = read(file);
    if (src.includes(oldText) && !src.includes(newText)) failed.push({ file, reason: "alter Text noch da", oldText: oldText.slice(0, 60) });
    if (!src.includes(newText)) failed.push({ file, reason: "neuer Text fehlt", newText: newText.slice(0, 60) });
  }
  const files = [...new Set(TEXT_CHANGES.map(([file]) => file))];
  return { count: TEXT_CHANGES.length, files: files.length, failed };
}

/* ---------- 2. Browser-Helfer ------------------------------------------- */

async function openPage(browser, stateFile, width, height) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    storageState: fs.existsSync(stateFile) ? stateFile : undefined,
  });
  await ctx.addInitScript((key) => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    window.__lcp = 0;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__lcp = Math.max(window.__lcp, entry.startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
  }, WELCOME_KEY);
  return { ctx, page: await ctx.newPage() };
}

const HINT_SELECTOR = [
  '[role="alert"]',
  '[role="status"]',
  ".startrow",
  ".tvgate__text",
  ".tvgate__kicker",
  ".tvu__klein",
  ".brett__state",
  ".fp-menu__kicker",
  ".memory__hint",
  ".memory__status",
  ".tvr__pairhint",
  ".tvr__warn",
  ".tvr__advice",
  ".tvr__statechip",
  ".tvr__status",
].join(",");

async function measureHints(page) {
  return page.evaluate((selector) => {
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return rect.width > 0 && rect.height > 0 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02 && !el.closest('[aria-hidden="true"]');
    };
    const items = [...document.querySelectorAll(selector)]
      .filter(visible)
      .map((el) => (el.textContent || "").trim().replace(/\s+/g, " "))
      .filter((text) => text.length > 2);
    const seen = new Map();
    for (const text of items) seen.set(text, (seen.get(text) || 0) + 1);
    const duplicates = [...seen.entries()].filter(([, count]) => count > 1).map(([text, count]) => ({ text, count }));
    return { count: items.length, duplicates };
  }, HINT_SELECTOR);
}

async function measureA11y(page, liveNeedles) {
  return page.evaluate((needles) => {
    const visible = (el, sr = false) => {
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const sizeOk = sr ? rect.width > 0 || rect.height > 0 : rect.width > 1 && rect.height > 1;
      return sizeOk && cs.display !== "none" && cs.visibility !== "hidden" && !el.closest('[aria-hidden="true"]');
    };
    const focusables = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => visible(el));
    const nameOf = (el) => {
      const labelledBy = el.getAttribute("aria-labelledby");
      const labelled = labelledBy
        ? labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ")
        : "";
      const labels = el.labels ? [...el.labels].map((label) => label.textContent || "").join(" ") : el.closest("label")?.textContent || "";
      return (el.getAttribute("aria-label") || labelled || labels || el.getAttribute("alt") || el.getAttribute("title") || el.textContent || "").trim().replace(/\s+/g, " ");
    };
    const unnamed = focusables
      .map((el) => ({ tag: el.tagName, cls: (el.className || "").toString().slice(0, 40), name: nameOf(el) }))
      .filter((item) => !item.name);
    const visibleSvgs = [...document.querySelectorAll("svg")].filter((svg) => visible(svg));
    const unnamedSymbols = visibleSvgs
      .filter((svg) => {
        if (svg.closest('[aria-hidden="true"]') || svg.getAttribute("aria-hidden") === "true") return false;
        const title = svg.querySelector("title")?.textContent?.trim();
        return !(svg.getAttribute("aria-label") || title || svg.getAttribute("role") === "img");
      })
      .map((svg) => ({ cls: (svg.getAttribute("class") || "").slice(0, 40) }));
    const lives = [...document.querySelectorAll("[aria-live]")]
      .filter((el) => visible(el, true))
      .map((el) => ({ cls: (el.className || "").toString().slice(0, 40), live: el.getAttribute("aria-live"), role: el.getAttribute("role"), text: (el.textContent || "").trim().replace(/\s+/g, " ") }));
    const liveOk = Object.fromEntries(
      Object.entries(needles).map(([key, needle]) => [key, lives.some((item) => item.text.toLowerCase().includes(needle.toLowerCase()))]),
    );
    return { focusableCount: focusables.length, unnamed, unnamedSymbols, lives, liveOk };
  }, liveNeedles);
}

async function walkKeyboard(page) {
  const steps = [];
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    await sleep(50);
    const step = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return { none: true };
      const cs = getComputedStyle(el);
      const focusVisible = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
      const labels = el.labels ? [...el.labels].map((label) => label.textContent || "").join(" ") : el.closest("label")?.textContent || "";
      const name = (el.getAttribute("aria-label") || labels || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
      return { tag: el.tagName, name, focusVisible };
    });
    steps.push(step);
    if (step.none) break;
  }
  const visited = steps.filter((step) => !step.none);
  return {
    steps: visited,
    count: visited.length,
    allVisible: visited.length > 0 && visited.every((step) => step.focusVisible),
    allNamed: visited.length > 0 && visited.every((step) => step.name.length > 0),
  };
}

async function checkKeyboard(browser, caseDef) {
  const { ctx, page } = await openPage(browser, caseDef.state, caseDef.width, caseDef.height);
  try {
    await page.goto(BASE + caseDef.route, { waitUntil: "domcontentloaded", timeout: 30000 });
    await sleep(700);
    const a11y = await measureA11y(page, caseDef.live ?? {});
    const walk = await walkKeyboard(page);
    await page.keyboard.press("Escape");
    await sleep(450);
    const afterEscape = await page.evaluate(() => location.pathname);
    const reasons = [];
    if (a11y.focusableCount === 0) reasons.push("keine fokussierbaren Elemente");
    if (a11y.unnamed.length) reasons.push(`${a11y.unnamed.length} Bedienelemente ohne Namen`);
    if (a11y.unnamedSymbols.length) reasons.push(`${a11y.unnamedSymbols.length} Symbole ohne Namen/aria-hidden`);
    if (!walk.allVisible) reasons.push("Fokus nicht sichtbar");
    if (!walk.allNamed) reasons.push("Fokusziel ohne Namen");
    for (const [key, ok] of Object.entries(a11y.liveOk)) if (!ok) reasons.push(`aria-live fehlt: ${key}`);
    if (afterEscape !== caseDef.escapeTo) reasons.push(`Escape führt nach ${afterEscape}, erwartet ${caseDef.escapeTo}`);
    const ok = reasons.length === 0;
    return {
      key: caseDef.key,
      route: caseDef.route,
      ok,
      reasons,
      focusableCount: a11y.focusableCount,
      unnamed: a11y.unnamed.slice(0, 5),
      unnamedSymbols: a11y.unnamedSymbols.slice(0, 5),
      live: a11y.lives,
      liveOk: a11y.liveOk,
      keyboardOrder: walk.steps.map((step) => `${step.tag}:${step.name}`).slice(0, 10),
      focusVisible: walk.allVisible,
      escapeTo: afterEscape,
      expectedEscapeTo: caseDef.escapeTo,
    };
  } finally {
    await ctx.close();
  }
}

/* ---------- 3. Kontrast -------------------------------------------------- */

async function measureContrast(page) {
  return page.evaluate(() => {
    const parseColor = (raw) => {
      if (!raw) return null;
      const s = raw.trim().toLowerCase();
      if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
      const hex = s.match(/^#([0-9a-f]{6})$/);
      if (hex) return { r: parseInt(hex[1].slice(0, 2), 16), g: parseInt(hex[1].slice(2, 4), 16), b: parseInt(hex[1].slice(4, 6), 16), a: 1 };
      const m = s.match(/^rgba?\(([^)]+)\)$/);
      if (!m) return null;
      const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      if (parts.length < 3 || parts.some((v) => Number.isNaN(v))) return null;
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    };
    const comp = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
      const l1 = lum(a);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const rgb = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
    const gradientColors = (image) => {
      const out = [];
      const re = /rgba?\([^)]*\)|#[0-9a-fA-F]{6}/g;
      let m;
      while ((m = re.exec(image))) {
        const c = parseColor(m[0]);
        if (c) out.push(c);
      }
      return out;
    };
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return rect.width > 1 && rect.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02 && !el.closest('[aria-hidden="true"]');
    };
    const backgroundsFor = (el) => {
      const chain = [];
      let cur = el;
      while (cur && cur !== document.documentElement) {
        chain.push(cur);
        cur = cur.parentElement;
      }
      chain.push(document.documentElement);
      let bgs = [{ r: 11, g: 13, b: 16, a: 1 }];
      const limit = (list) => {
        const seen = new Set();
        const unique = [];
        for (const item of list) {
          const key = `${Math.round(item.r)},${Math.round(item.g)},${Math.round(item.b)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          unique.push(item);
          if (unique.length >= 24) break;
        }
        return unique;
      };
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        const cs = getComputedStyle(chain[i]);
        const bgc = parseColor(cs.backgroundColor);
        if (bgc && bgc.a > 0) bgs = limit(bgs.map((bg) => (bgc.a >= 1 ? bgc : comp(bgc, bg))));
        const tokens = gradientColors(cs.backgroundImage || "");
        if (tokens.length > 0) {
          const next = [];
          for (const bg of bgs) {
            for (const token of tokens) next.push(token.a >= 1 ? token : comp(token, bg));
          }
          bgs = limit(next);
        }
      }
      return bgs;
    };
    const failures = [];
    const all = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || "").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || !visible(el) || el instanceof SVGElement) continue;
      const cs = getComputedStyle(el);
      const fg0 = parseColor(cs.color);
      if (!fg0) continue;
      const bgs = backgroundsFor(el);
      let minRatio = Infinity;
      let worstBg = bgs[0];
      for (const bg of bgs) {
        const fg = fg0.a >= 1 ? fg0 : comp(fg0, bg);
        const r = ratio(fg, bg);
        if (r < minRatio) {
          minRatio = r;
          worstBg = bg;
        }
      }
      const px = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = px >= 24 || (px >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      const item = {
        text: text.slice(0, 50),
        cls: (el.className || "").toString().slice(0, 40),
        px,
        weight,
        large,
        color: cs.color,
        bg: rgb(worstBg),
        ratio: Math.round(minRatio * 100) / 100,
        need,
      };
      all.push(item);
      if (minRatio < need) failures.push(item);
    }
    const normal = all.filter((item) => !item.large);
    const large = all.filter((item) => item.large);
    const minBy = (items) => items.reduce((best, item) => (!best || item.ratio < best.ratio ? item : best), null);
    const uniqueFailures = [];
    const seenFailures = new Set();
    for (const item of failures.sort((a, b) => a.ratio - b.ratio)) {
      const key = `${item.cls}|${item.text}`;
      if (seenFailures.has(key)) continue;
      seenFailures.add(key);
      uniqueFailures.push(item);
    }
    return {
      textCount: all.length,
      normalMin: minBy(normal),
      largeMin: minBy(large),
      failures: uniqueFailures.slice(0, 20),
      failureCount: failures.length,
    };
  });
}

async function checkContrast(browser, caseDef) {
  const { ctx, page } = await openPage(browser, caseDef.state, caseDef.width, caseDef.height);
  try {
    await page.goto(BASE + caseDef.route, { waitUntil: "domcontentloaded", timeout: 30000 });
    await sleep(1200);
    return { key: caseDef.key, route: caseDef.route, ...(await measureContrast(page)) };
  } finally {
    await ctx.close();
  }
}

/* ---------- 4. Tempo ----------------------------------------------------- */

async function measureTiming(browser, route, key) {
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const { ctx, page } = await openPage(browser, FAMILY_STATE, 390, 844);
    try {
      await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 30000 });
      const atDcl = await page.evaluate(() => ({
        rows: [...document.querySelectorAll(".startrow")].map((el) => (el.textContent || "").trim().replace(/\s+/g, " ")),
        rowsVisible: [...document.querySelectorAll(".startrow")].filter((el) => el.getBoundingClientRect().height > 1).length,
        canvas: Boolean(document.querySelector("[data-start-house] canvas")),
        sceneReady: document.querySelector("[data-start-house] [data-3d-ready]")?.getAttribute("data-3d-ready") ?? null,
      }));
      await page.waitForLoadState("load");
      await sleep(1400);
      const m = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const res = performance.getEntriesByType("resource");
        const jsRes = res.filter((r) => r.name.includes("/_next/static/chunks/"));
        const sum = (list, fn = (r) => r.encodedBodySize || 0) => list.reduce((total, r) => total + fn(r), 0);
        const lateJs = res
          .filter((r) => r.name.includes("/_next/static/chunks/") && r.startTime >= (nav.loadEventEnd || nav.domContentLoadedEventEnd))
          .map((r) => ({ name: r.name.split("/").pop()?.slice(0, 28), start: Math.round(r.startTime), bytes: r.encodedBodySize || 0 }));
        return {
          ttfb: Math.round(nav.responseStart),
          dcl: Math.round(nav.domContentLoadedEventEnd),
          load: Math.round(nav.loadEventEnd),
          lcp: Math.round(window.__lcp || 0),
          fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0),
          js: sum(jsRes),
          css: sum(res.filter((r) => r.name.endsWith(".css"))),
          total: sum(res),
          resourceCount: res.length,
          lateJs,
          start: {
            hasHouse: Boolean(document.querySelector("[data-start-house]")),
            canvas: Boolean(document.querySelector("[data-start-house] canvas")),
            sceneReady: document.querySelector("[data-start-house] [data-3d-ready]")?.getAttribute("data-3d-ready") ?? null,
            figureCount: document.querySelectorAll("[data-start-figure]").length,
            rows: [...document.querySelectorAll(".startrow")].map((el) => (el.textContent || "").trim().replace(/\s+/g, " ")),
          },
        };
      });
      runs.push({ ...m, atDcl });
    } finally {
      await ctx.close();
    }
  }
  const med = (field) => {
    const values = runs.map((run) => run[field]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  const summary = {};
  for (const field of ["ttfb", "fcp", "dcl", "lcp", "load", "js", "css", "total", "resourceCount"]) summary[field] = med(field);
  const startChecks = runs.map((run) => ({
    rowsAtDcl: run.atDcl.rows.length,
    rowsVisibleAtDcl: run.atDcl.rowsVisible,
    rowTexts: run.atDcl.rows,
    canvasAtDcl: run.atDcl.canvas,
    canvasAfterIdle: run.start.canvas,
    sceneReadyAfterIdle: run.start.sceneReady,
    figureCount: run.start.figureCount,
    lateJs: run.lateJs,
  }));
  return { key, runs, summary, startChecks };
}

/* ---------- 5. Durchlauf ------------------------------------------------- */

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const out = {
  rune: 37,
  welle: 7,
  base: BASE,
  generatedAt: new Date().toISOString(),
  texte: null,
  doppelteHinweise: null,
  tastatur: null,
  kontrast: null,
  ladezeiten: null,
  screenshots: [],
  failures: [],
};
let startOk = false;
let startChecks = [];

try {
  /* Texte */
  out.texte = checkTexts();

  const KEYBOARD_CASES = [
    { key: "start", route: "/", width: 390, height: 844, state: FAMILY_STATE, live: { punkte: "Punkte:" }, escapeTo: "/" },
    { key: "fernbedienung", route: "/fernbedienung", width: 390, height: 844, state: FAMILY_STATE, live: { kopplung: "gekoppelt" }, escapeTo: "/" },
    { key: "brett", route: "/familieparty/brett", width: 390, height: 844, state: FAMILY_STATE, live: {}, escapeTo: "/bereich/spiele" },
    { key: "solo", route: "/spiele/solo", width: 390, height: 844, state: FAMILY_STATE, live: {}, escapeTo: "/bereich/spiele" },
    { key: "familieparty", route: "/familieparty", width: 390, height: 844, state: FAMILY_STATE, live: {}, escapeTo: "/bereich/spiele" },
    { key: "tv", route: "/tv", width: 1920, height: 1080, state: TV_STATE, live: {}, escapeTo: "/tv" },
    { key: "tv-familieparty", route: "/tv/familieparty", width: 1920, height: 1080, state: TV_STATE, live: {}, escapeTo: "/tv/buehne" },
  ];
  const keyboardPages = [];
  for (const caseDef of KEYBOARD_CASES) keyboardPages.push(await checkKeyboard(browser, caseDef));

  // TV-Status und Kopplung: DOM-Live-Regionen im Quelltext belegt, Kopplung zusätzlich im Browser.
  const remoteSource = fs.readFileSync("components/tv/TvRemote.tsx", "utf8");
  const sourceLive = {
    tvStatus: /className=\{online \? "tvr__status is-on" : "tvr__status"\}[\s\S]{0,160}role="status"[\s\S]{0,80}aria-live="polite"/.test(remoteSource),
    kopplung: /role="status"\s+aria-live="polite"/.test(remoteSource),
    punkte: fs.readFileSync("components/start/StartHouse.tsx", "utf8").includes('aria-live="polite"'),
  };
  out.tastatur = {
    gruen: keyboardPages.every((page) => page.ok) && sourceLive.tvStatus && sourceLive.kopplung && sourceLive.punkte,
    ariaLive: {
      punkteBrowser: keyboardPages.find((page) => page.key === "start")?.liveOk?.punkte ?? false,
      kopplungBrowser: keyboardPages.find((page) => page.key === "fernbedienung")?.liveOk?.kopplung ?? false,
      tvStatusQuelle: sourceLive.tvStatus,
      kopplungQuelle: sourceLive.kopplung,
      punkteQuelle: sourceLive.punkte,
    },
    pages: keyboardPages,
  };

  /* Doppelte Hinweise auf den vier sichtbaren Flächen */
  const hintCases = [
    { key: "start", route: "/", width: 390, height: 844, state: FAMILY_STATE },
    { key: "fernbedienung", route: "/fernbedienung", width: 390, height: 844, state: FAMILY_STATE },
    { key: "brett", route: "/familieparty/brett", width: 390, height: 844, state: FAMILY_STATE },
    { key: "tv", route: "/tv", width: 1920, height: 1080, state: TV_STATE },
  ];
  const hintPages = [];
  for (const caseDef of hintCases) {
    const { ctx, page } = await openPage(browser, caseDef.state, caseDef.width, caseDef.height);
    try {
      await page.goto(BASE + caseDef.route, { waitUntil: "domcontentloaded", timeout: 30000 });
      await sleep(900);
      hintPages.push({ key: caseDef.key, ...(await measureHints(page)) });
    } finally {
      await ctx.close();
    }
  }
  out.doppelteHinweise = {
    count: hintPages.reduce((total, page) => total + page.duplicates.length, 0),
    pages: hintPages,
  };

  /* Kontrast */
  const contrastCases = [
    { key: "start", route: "/", width: 390, height: 844, state: FAMILY_STATE },
    { key: "fernbedienung", route: "/fernbedienung", width: 390, height: 844, state: FAMILY_STATE },
    { key: "brett", route: "/familieparty/brett", width: 390, height: 844, state: FAMILY_STATE },
    { key: "solo", route: "/spiele/solo", width: 390, height: 844, state: FAMILY_STATE },
    { key: "familieparty", route: "/familieparty", width: 390, height: 844, state: FAMILY_STATE },
    { key: "spiele", route: "/bereich/spiele", width: 390, height: 844, state: FAMILY_STATE },
    { key: "tv", route: "/tv", width: 1920, height: 1080, state: TV_STATE },
    { key: "tv-familieparty", route: "/tv/familieparty", width: 1920, height: 1080, state: TV_STATE },
    { key: "tv-kisten", route: "/tv/kisten", width: 1920, height: 1080, state: TV_STATE },
  ];
  const contrastPages = [];
  for (const caseDef of contrastCases) contrastPages.push(await checkContrast(browser, caseDef));
  const normalMin = contrastPages.map((page) => page.normalMin).filter(Boolean).sort((a, b) => a.ratio - b.ratio)[0] ?? null;
  const largeMin = contrastPages.map((page) => page.largeMin).filter(Boolean).sort((a, b) => a.ratio - b.ratio)[0] ?? null;
  out.kontrast = {
    grenzeNormal: 4.5,
    grenzeGross: 3,
    verstoesse: contrastPages.reduce((total, page) => total + page.failureCount, 0),
    normalMin,
    largeMin,
    pages: contrastPages.map((page) => ({
      key: page.key,
      route: page.route,
      textCount: page.textCount,
      normalMin: page.normalMin,
      largeMin: page.largeMin,
      failureCount: page.failureCount,
      failures: page.failures,
    })),
  };

  /* Tempo */
  const startTiming = await measureTiming(browser, "/", "start");
  const remoteTiming = await measureTiming(browser, "/fernbedienung", "fernbedienung");
  const after = { start: startTiming.summary, fernbedienung: remoteTiming.summary };
  const delta = (key, field) => after[key][field] - BEFORE[key][field];
  out.ladezeiten = {
    einheit: "ms, Bytes; Median aus 3 Läufen, frische Kontexte, 390x844",
    vorher: BEFORE,
    nachher: after,
    aenderung: {
      start: { ttfb: delta("start", "ttfb"), fcp: delta("start", "fcp"), dcl: delta("start", "dcl"), lcp: delta("start", "lcp"), load: delta("start", "load") },
      fernbedienung: {
        ttfb: delta("fernbedienung", "ttfb"),
        fcp: delta("fernbedienung", "fcp"),
        dcl: delta("fernbedienung", "dcl"),
        lcp: delta("fernbedienung", "lcp"),
        load: delta("fernbedienung", "load"),
      },
    },
    bremsen: [
      {
        name: "3D-Haus lud direkt beim Start",
        before: "HausScene/three.js-Chunks (171.824 B + 52.054 B) wurden beim ersten Rendern angefordert.",
        fix: "StartHouse lädt Haus3dStage erst nach load + requestIdleCallback; Figuren, Punkte, SVG-Fallback und die zwei Textzeilen stehen vorher.",
      },
      {
        name: "Datenbankabfragen liefen nacheinander",
        before: "loadStartData wartete auf Snapshot, Müll, Bestätigungen, Wochenpack und Einkauf sequenziell; /fernbedienung las readGuestControl doppelt.",
        fix: "Start-Daten laden per Promise.all; readRemotePoll bekommt guestControl von /fernbedienung durchgereicht.",
      },
      {
        name: "Beide Root-Schriften wurden vorgeladen",
        before: "Inter und Inter_Tight luden je ~45–48 KB woff2 per Preload vor dem ersten Bild.",
        fix: "Inter_Tight mit preload:false; Inter bleibt vorgeladen, Inter_Tight kommt mit display:swap beim ersten Gebrauch.",
      },
    ],
    start: startTiming,
    fernbedienung: remoteTiming,
  };
  startChecks = startTiming.startChecks;
  startOk =
    startChecks.every(
      (run) =>
        run.rowsAtDcl === 2 &&
        run.rowsVisibleAtDcl === 2 &&
        !run.canvasAtDcl &&
        run.canvasAfterIdle &&
        run.figureCount >= 2 &&
        run.lateJs.some((res) => res.bytes > 50000),
    );
  if (!startOk) out.failures.push({ key: "start-3d", reasons: ["3D-Haus lädt nicht nachweisbar nach den zwei Zeilen"] });

  /* Screenshots nachher */
  const shots = [
    { key: "start", route: "/", width: 390, height: 844, state: FAMILY_STATE, wait: 2500 },
    { key: "fernbedienung", route: "/fernbedienung", width: 390, height: 844, state: FAMILY_STATE, wait: 1500 },
    { key: "familieparty-brett", route: "/familieparty/brett", width: 390, height: 844, state: FAMILY_STATE, wait: 1000 },
    { key: "tv", route: "/tv", width: 1920, height: 1080, state: TV_STATE, wait: 2200 },
  ];
  for (const shot of shots) {
    const { ctx, page } = await openPage(browser, shot.state, shot.width, shot.height);
    try {
      await page.goto(BASE + shot.route, { waitUntil: "domcontentloaded", timeout: 30000 });
      await sleep(shot.wait);
      const file = `nachher-${shot.key}-${shot.width}x${shot.height}.png`;
      await page.screenshot({ path: path.join(OUT, file) });
      out.screenshots.push({ key: shot.key, route: shot.route, viewport: `${shot.width}x${shot.height}`, file: path.join(OUT, file) });
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}

/* ---------- 6. Zusammenfassung ------------------------------------------ */

if (out.texte.failed.length) out.failures.push({ key: "texte", reasons: out.texte.failed });
if (out.doppelteHinweise.count > 0) out.failures.push({ key: "doppelte-hinweise", reasons: out.doppelteHinweise.pages.filter((p) => p.duplicates.length) });
if (!out.tastatur.gruen) out.failures.push({ key: "tastatur", reasons: out.tastatur.pages.filter((p) => !p.ok) });
if (out.kontrast.verstoesse > 0) out.failures.push({ key: "kontrast", reasons: out.kontrast.pages.filter((p) => p.failureCount) });

out.summary = {
  texteGeaendert: out.texte.count,
  textDateien: out.texte.files,
  textFehler: out.texte.failed.length,
  doppelteHinweise: out.doppelteHinweise.count,
  tastaturGruen: out.tastatur.gruen,
  tastaturSeiten: out.tastatur.pages.length,
  tastaturOk: out.tastatur.pages.filter((p) => p.ok).length,
  kontrastVerstoesse: out.kontrast.verstoesse,
  kontrastNormalMin: out.kontrast.normalMin?.ratio ?? 0,
  kontrastGrossMin: out.kontrast.largeMin?.ratio ?? 0,
  lcpStartVorher: BEFORE.start.lcp,
  lcpStartNachher: out.ladezeiten.nachher.start.lcp,
  lcpFernVorher: BEFORE.fernbedienung.lcp,
  lcpFernNachher: out.ladezeiten.nachher.fernbedienung.lcp,
  dclStartVorher: BEFORE.start.dcl,
  dclStartNachher: out.ladezeiten.nachher.start.dcl,
  dclFernVorher: BEFORE.fernbedienung.dcl,
  dclFernNachher: out.ladezeiten.nachher.fernbedienung.dcl,
  start3dNachgeladen: startOk,
  screenshots: out.screenshots.length,
  fehlgeschlagen: out.failures.length,
};

fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log(`TEXTE ${out.texte.count} geaendert in ${out.texte.files} Dateien, Fehler ${out.texte.failed.length}`);
for (const page of out.texte.failed) console.log("  TEXT-FEHLER", JSON.stringify(page));
console.log(`HINWEISE doppelt ${out.doppelteHinweise.count}`);
for (const page of out.doppelteHinweise.pages) if (page.duplicates.length) console.log("  DUP", page.key, JSON.stringify(page.duplicates));
for (const page of out.tastatur.pages) {
  console.log(`TASTATUR ${page.key.padEnd(16)} ${page.ok ? "OK  " : "FAIL"} fokussierbar=${page.focusableCount} fokus=${page.focusVisible} escape=${page.escapeTo}${page.reasons.length ? " reasons=" + page.reasons.join(", ") : ""}`);
  if (page.unnamed.length) console.log("  UNNAMED", JSON.stringify(page.unnamed));
  if (page.unnamedSymbols.length) console.log("  SYMBOLE", JSON.stringify(page.unnamedSymbols));
}
console.log("ARIA-LIVE", JSON.stringify(out.tastatur.ariaLive));
console.log(
  `KONTRAST Verstoesse=${out.kontrast.verstoesse} normalMin=${out.kontrast.normalMin?.ratio} (${out.kontrast.normalMin?.cls} ${out.kontrast.normalMin?.text}) grossMin=${out.kontrast.largeMin?.ratio} (${out.kontrast.largeMin?.cls} ${out.kontrast.largeMin?.text})`,
);
for (const page of out.kontrast.pages) {
  if (page.failureCount) console.log("  KONTRAST-FEHLER", page.key, JSON.stringify(page.failures.slice(0, 5)));
}
console.log("LADEZEITEN", JSON.stringify({ vorher: BEFORE, nachher: out.ladezeiten.nachher, aenderung: out.ladezeiten.aenderung }));
console.log("START-3D", JSON.stringify(startChecks.map((run) => ({ rows: run.rowsAtDcl, canvasDcl: run.canvasAtDcl, canvasIdle: run.canvasAfterIdle, sceneReady: run.sceneReadyAfterIdle, lateJs: run.lateJs }))));
console.log("SCREENSHOTS", out.screenshots.map((shot) => shot.file).join(", "));
console.log("SUMMARY", JSON.stringify(out.summary));
if (out.failures.length) console.log("FAILURES", JSON.stringify(out.failures).slice(0, 2500));
process.exit(out.failures.length ? 1 : 0);
