#!/usr/bin/env node
/**
 * Fernbedienung am Handy auf Weltklasse (390×844): jeder Knopf einzeln.
 *
 * Geprüft wird:
 *  - Jeder sichtbare Knopf der Fernbedienung ist mindestens 44 × 44 px groß
 *    (Startansicht, geöffnete Karte, Aufgabendialog).
 *  - Jede Berührung zeigt innerhalb von 150 ms eine sichtbare Rückmeldung
 *    (gedrückt-Zustand data-tvrc-gedrueckt, gelber Ring) und vibriert, wo das
 *    Gerät es kann (navigator.vibrate wird mitgezählt). Gemessen ab
 *    pointerdown bis das Merkmal im DOM steht.
 *  - Kein toter Knopf: Jeder Knopf tut etwas. Knöpfe, die am TV nichts
 *    bewirken können („Zurück“/„Start“ auf der Startseite mit Fokus „Heute“),
 *    sind sichtbar abgeschaltet (aria-disabled) statt wirkungslos.
 *  - Der TV-Wechsel bleibt unter 300 ms (Karten, „Am TV öffnen“, Aktionen,
 *    „Offene Aufgaben am TV“, „Zurück“, „Start“, Aufgabe zeigen) – gemessen ab
 *    Berührung am Handy bis Pfad-/Ansichtswechsel am TV.
 *
 * Aufruf: node scripts/fernbedienung-weltklasse-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const OUT = path.join("screenshots", "fernbedienung-weltklasse");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const metrics = { tipps: [], groessen: [] };

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, timeoutMs = 4000, stepMs = 50) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

const GRENZE_MS = 150;
const WECHSEL_MS = 300;

let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const { phone, tvCtx, phoneCtx } = await pairRemote(browser, kit.base, {
    adminState: kit.states.AUTH_STATE,
    tvState: kit.states.TV_STATE,
  });
  const tv = tvCtx.pages()[0] ?? (await tvCtx.newPage());
  await tv.setViewportSize({ width: 1280, height: 720 });
  const pageErrors = [];
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 160)}`));
  phone.on("pageerror", (e) => pageErrors.push(`Handy: ${String(e).slice(0, 160)}`));

  // Vibrations-Zähler und Spuren: vor dem Neuladen setzen, damit sie ab dem
  // ersten Skript laufen.
  await phoneCtx.addInitScript(() => {
    window.__vib = 0;
    try {
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: () => {
          window.__vib += 1;
          return true;
        },
      });
    } catch {
      // ohne Vibrationsmotor bleibt der Zähler bei 0
    }
  });
  await phone.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.waitForSelector("[data-tvrc]", { timeout: 30000 });
  await tv.goto(`${kit.base}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await tv.waitForFunction(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === "wer-was", null, { timeout: 8000 }).catch(() => undefined);
  await sleep(1200);

  await phone.evaluate(() => {
    window.__tippAt = 0;
    window.__fbAt = 0;
    window.__vibVor = 0;
    if (window.__spurHaken) return;
    window.__spurHaken = true;
    document.addEventListener(
      "pointerdown",
      () => {
        window.__tippAt = Date.now();
      },
      true,
    );
    new MutationObserver((liste) => {
      for (const m of liste) {
        if (m.type === "attributes" && m.attributeName === "data-tvrc-gedrueckt" && m.target.hasAttribute("data-tvrc-gedrueckt")) {
          if (!window.__fbAt || Date.now() > window.__fbAt) window.__fbAt = Date.now();
        }
      }
    }).observe(document.querySelector("[data-tvrc]"), {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-tvrc-gedrueckt"],
    });
  });
  await tv.evaluate(() => {
    window.__tvSpur = { pfade: [], ansichten: [], aufgaben: [] };
    if (window.__tvSpurTimer) clearInterval(window.__tvSpurTimer);
    let pfad = location.pathname;
    // W2: Die Dia-Show wechselt ihre Folien von selbst; ein Fernbedienungs-Kartenwechsel
    // pausiert sie (Pause-Zeitpunkt ändert sich). Nur diese Reaktion wird gespurt,
    // damit der automatische 12-Sekunden-Takt die Messung nicht verfälscht.
    let ansicht = document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-pause-bis") ?? null;
    let aufgabeDa = Boolean(document.querySelector("[data-tv-aufgabe]"));
    window.__tvSpurTimer = setInterval(() => {
      if (location.pathname !== pfad) {
        pfad = location.pathname;
        window.__tvSpur.pfade.push({ at: Date.now(), pfad });
        ansicht = document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-pause-bis") ?? null;
      }
      const a = document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-pause-bis") ?? null;
      if (a && a !== "" && a !== ansicht) {
        ansicht = a;
        window.__tvSpur.ansichten.push({ at: Date.now(), ansicht: "pause" });
      }
      const da = Boolean(document.querySelector("[data-tv-aufgabe]"));
      if (da && !aufgabeDa) window.__tvSpur.aufgaben.push({ at: Date.now(), titel: (document.querySelector("[data-tv-aufgabe-titel]")?.textContent ?? "").trim().slice(0, 60) });
      aufgabeDa = da;
    }, 5);
  });

  /** Misst Größe aller sichtbaren Knöpfe der Fernbedienung (inkl. Dialog). */
  const messeGroessen = async (stelle) => {
    const liste = await phone.evaluate(() =>
      [...document.querySelectorAll("main.tvrc button, main.tvrc a")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          const name =
            el.getAttribute("data-tvrc-card") ||
            el.getAttribute("data-tvrc-open") !== null && "data-tvrc-open" ||
            el.getAttribute("data-tvrc-open-offen") !== null && "data-tvrc-open-offen" ||
            [...el.attributes].find((a) => a.name.startsWith("data-tvrc-"))?.name ||
            (el.textContent ?? "").trim().slice(0, 20);
          return { name: String(name), w: Math.round(r.width), h: Math.round(r.height) };
        }),
    );
    for (const e of liste) metrics.groessen.push({ stelle, ...e });
    return liste;
  };

  /**
   * Tippt einen Knopf an und misst Rückmeldung, Haptik und TV-Wechsel.
   * erwarteTv: true = TV muss wechseln, false = TV bleibt, "egal" = nur messen.
   */
  const tippe = async (sel, name, { erwarteTv = true, tvGrenze = WECHSEL_MS } = {}) => {
    const el = phone.locator(sel).first();
    await el.waitFor({ state: "visible", timeout: 5000 });
    const groesse = await el.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    await phone.evaluate(() => {
      window.__tippAt = 0;
      window.__fbAt = 0;
      window.__vibVor = window.__vib;
    });
    await tv.evaluate(() => {
      window.__tvSpur = { pfade: [], ansichten: [], aufgaben: [] };
    });
    await el.click({ timeout: 5000 });
    await waitFor(async () => (await phone.evaluate(() => window.__fbAt)) > 0, 800, 10);
    if (erwarteTv === true) {
      await waitFor(async () => {
        const s = await tv.evaluate(() => window.__tvSpur);
        return s.pfade.length + s.ansichten.length + s.aufgaben.length > 0;
      }, 1500, 15);
    }
    await sleep(60);
    const p = await phone.evaluate(() => ({
      tipp: window.__tippAt || null,
      fb: window.__fbAt || null,
      vib: window.__vib - window.__vibVor,
    }));
    const s = await tv.evaluate(() => window.__tvSpur);
    const fbMs = p.tipp && p.fb ? p.fb - p.tipp : null;
    const erstes = s.pfade[0] ?? s.ansichten[0] ?? s.aufgaben[0] ?? null;
    const tvMs = erstes && p.tipp ? erstes.at - p.tipp : null;
    const eintrag = {
      name,
      w: groesse.w,
      h: groesse.h,
      fbMs,
      vib: p.vib,
      tvMs,
      tvZiel: s.pfade[0]?.pfad ?? (s.ansichten[0] ? `ansicht:${s.ansichten[0].ansicht}` : null) ?? (s.aufgaben[0] ? `aufgabe:${s.aufgaben[0].titel}` : null),
      okGroesse: groesse.w >= 44 && groesse.h >= 44,
      okFb: fbMs !== null && fbMs < GRENZE_MS,
      okVib: p.vib >= 1,
      erwarteTv,
    };
    metrics.tipps.push(eintrag);
    if (erwarteTv === true) eintrag.okTv = tvMs !== null && tvMs < tvGrenze;
    return eintrag;
  };

  /** Wartet, bis der TV wieder auf /tv mit Ansicht „heute“ steht. */
  const tvAufStart = async () => {
    await tv.waitForFunction(() => location.pathname === "/tv", null, { timeout: 5000 }).catch(() => undefined);
    await tv.waitForFunction(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === "wer-was", null, { timeout: 5000 }).catch(() => undefined);
    await sleep(350);
  };

  // ---------------------------------------------------------------- Start ----
  // Erst aufräumen: Der Fernbedienungs-Zustand kann aus früheren Sitzungen
  // eine ältere Navigation tragen. „Start“ setzt ihn auf Start/„Heute“ zurück.
  if ((await phone.getAttribute("[data-tvrc-start]", "aria-disabled")) !== "true") {
    await phone.locator("[data-tvrc-start]").click();
    await waitFor(async () => (await phone.getAttribute("[data-tvrc-start]", "aria-disabled")) === "true", 4000, 50);
    await sleep(300);
  }
  await messeGroessen("start");
  const startKnopf = await phone.evaluate(() => ({
    back: document.querySelector("[data-tvrc-back]")?.getAttribute("aria-disabled"),
    start: document.querySelector("[data-tvrc-start]")?.getAttribute("aria-disabled"),
    gast: Boolean(document.querySelector("[data-tvrc-guest-toggle]")),
  }));
  metrics.start = startKnopf;
  check(
    "Wenn die Fernbedienung auf der Startseite steht und der TV auf „Heute“ läuft, dann sind „Zurück“ und „Start“ sichtbar abgeschaltet (aria-disabled) statt wirkungslos – kein toter Knopf.",
    startKnopf.back === "true" && startKnopf.start === "true" && startKnopf.gast,
    startKnopf,
  );

  // --------------------------------------------------------------- Karten ----
  const karten = await phone.locator("[data-tvrc-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-tvrc-card")));
  // Aufwärmen: Jede Karte einmal öffnen und mit „Start“ zurückgehen, ohne zu
  // messen. So sind die Routen im TV geladen und vorgeladen (wie nach dem
  // ersten Gebrauch); gemessen wird der warme Wechsel.
  for (const slug of karten) {
    await phone.locator(`[data-tvrc-card="${slug}"]`).click();
    await waitFor(async () => (await tv.evaluate(() => location.pathname)) !== "/tv", 2500, 30);
    await sleep(500);
    await phone.locator("[data-tvrc-start]").click();
    await tvAufStart();
  }
  await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);
  const kartenErgebnis = [];
  let aktionGeprueft = null;
  for (const slug of karten) {
    const r = await tippe(`[data-tvrc-card="${slug}"]`, `Karte ${slug}`, { erwarteTv: true });
    await sleep(350);
    // Auf der Karte: Aktionen vorhanden? Dann die erste antippen.
    const aktionen = await phone.locator("[data-tvrc-action]").evaluateAll((els) =>
      els.filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.getAttribute("data-tvrc-action")),
    );
    if (aktionen.length > 0 && !aktionGeprueft) {
      const tvPfadJetzt = await tv.evaluate(() => location.pathname);
      const ziel = aktionen.find((href) => href !== tvPfadJetzt);
      if (ziel) {
        await messeGroessen(`karte-${slug}`);
        const a = await tippe(`[data-tvrc-action="${ziel}"]`, `Aktion ${ziel}`, { erwarteTv: true });
        aktionGeprueft = { slug, ...a };
        await sleep(400);
      }
    }
    await messeGroessen(`karte-${slug}`);
    const start = await tippe("[data-tvrc-start]", "Start", { erwarteTv: true });
    kartenErgebnis.push({ slug, oeffnen: r, start });
    await tvAufStart();
    await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);
  }
  metrics.karten = kartenErgebnis.map((k) => ({ slug: k.slug, oeffnenMs: k.oeffnen.tvMs, ziel: k.oeffnen.tvZiel, startMs: k.start.tvMs, startZiel: k.start.tvZiel }));
  check(
    `Wenn ich am Handy jede der ${karten.length} Karten antippe, dann öffnet der TV sie in unter 300 ms, und „Start“ bringt ihn in unter 300 ms zurück auf /tv (${metrics.karten.map((k) => `${k.slug}: ${k.oeffnenMs}/${k.startMs} ms`).join(", ")}).`,
    karten.length >= 3 &&
      kartenErgebnis.every((k) => k.oeffnen.okTv && k.start.okTv && k.start.tvZiel === "/tv"),
    metrics.karten,
  );

  // ------------------------------------------------------------------ Zurück -
  // Vom geöffneten Kartenbild (Seite am TV) zurück zur Startseite.
  const ersteKarte = karten[0];
  await tippe(`[data-tvrc-card="${ersteKarte}"]`, `Karte ${ersteKarte}`, { erwarteTv: true });
  await sleep(450);
  const zurueckAktiv = await phone.locator("[data-tvrc-back]").getAttribute("aria-disabled");
  const back = await tippe("[data-tvrc-back]", "Zurück", { erwarteTv: true });
  await sleep(400);
  metrics.zurueck = { aktiv: zurueckAktiv, back };
  check(
    "Wenn eine Karte am TV geöffnet ist und ich am Handy „Zurück“ drücke, dann ist der Knopf aktiv und der TV steht in unter 300 ms wieder auf der Startseite.",
    zurueckAktiv === "false" && back.okTv && back.tvZiel === "/tv",
    metrics.zurueck,
  );
  await tvAufStart();
  await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);

  // ------------------------------------------------------- Am TV öffnen / offen -
  const oeffnen = await tippe("[data-tvrc-open]", "Am TV öffnen", { erwarteTv: true });
  await sleep(450);
  const startNachOeffnen = await tippe("[data-tvrc-start]", "Start", { erwarteTv: true });
  await tvAufStart();
  await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);
  const offen = await tippe("[data-tvrc-open-offen]", "Offene Aufgaben am TV", { erwarteTv: true });
  await sleep(500);
  const startNachOffen = await tippe("[data-tvrc-start]", "Start", { erwarteTv: true });
  await tvAufStart();
  await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);
  metrics.oeffnen = { oeffnen, startNachOeffnen, offen, startNachOffen };
  check(
    `Wenn ich „Am TV öffnen“ oder „Offene Aufgaben am TV“ drücke, dann wechselt der TV in unter 300 ms (${oeffnen.tvMs} ms → ${oeffnen.tvZiel}; ${offen.tvMs} ms → ${offen.tvZiel}), und „Start“ holt ihn in unter 300 ms zurück (${startNachOeffnen.tvMs} ms, ${startNachOffen.tvMs} ms).`,
    oeffnen.okTv && startNachOeffnen.okTv && startNachOeffnen.tvZiel === "/tv" && offen.okTv && offen.tvZiel === "/tv/offen" && startNachOffen.okTv && startNachOffen.tvZiel === "/tv",
    metrics.oeffnen,
  );

  // ------------------------------------------------------- Aufgabendialog -----
  // Öffnen ohne TV-Befehl: Rückmeldung + Haptik, Dialog erscheint.
  await phone.evaluate(() => {
    window.__tippAt = 0;
    window.__fbAt = 0;
    window.__vibVor = window.__vib;
  });
  await phone.locator("[data-tvrc-tasks-open]").click();
  await phone.waitForSelector("[data-tvrc-tasks]", { timeout: 4000 });
  const dialogMs = await phone.evaluate(() => (window.__tippAt ? Date.now() - window.__tippAt : null));
  await sleep(500);
  const dialogStart = {
    fbMs: await phone.evaluate(() => (window.__fbAt && window.__tippAt ? window.__fbAt - window.__tippAt : null)),
    vib: await phone.evaluate(() => window.__vib - window.__vibVor),
    dialogMs,
  };
  metrics.dialog = { start: dialogStart, tipps: [] };
  await messeGroessen("aufgaben");
  await phone.screenshot({ path: path.join(OUT, "aufgaben-dialog-390x844.png") });

  const dialogTipps = [];
  const filterKnopf = async (sel) =>
    phone.evaluate((s) => document.querySelector(s)?.tagName === "BUTTON" && document.querySelector(s).getBoundingClientRect().height > 0, sel);
  for (const [sel, name] of [
    ['[data-tvrc-scope="all"]', "Alle Aufgaben"],
    ['[data-tvrc-scope="open"]', "Offene Aufgaben"],
    ["[data-tvrc-filter-person]", "Person filtern"],
    ["[data-tvrc-filter-area]", "Bereich filtern"],
  ]) {
    if ((await phone.locator(sel).count()) > 0 && (await filterKnopf(sel))) {
      const r = await tippe(sel, name, { erwarteTv: false });
      dialogTipps.push(r);
      await sleep(250);
    }
  }
  // Suche tippen → „Leeren“-Knopf erscheint → antippen.
  const suche = phone.locator("[data-tvrc-task-search]");
  if ((await suche.count()) > 0) {
    await suche.fill("a");
    await sleep(300);
    const leeren = phone.locator("[data-tvrc-task-clear]");
    if ((await leeren.count()) > 0 && (await leeren.first().isVisible().catch(() => false))) {
      dialogTipps.push(await tippe("[data-tvrc-task-clear]", "Suche leeren", { erwarteTv: false }));
      await sleep(300);
    }
  }
  // Schließen.
  await phone.evaluate(() => {
    window.__tippAt = 0;
    window.__fbAt = 0;
    window.__vibVor = window.__vib;
  });
  await phone.locator("[data-tvrc-tasks-close]").click();
  await phone.waitForSelector("[data-tvrc-tasks]", { state: "detached", timeout: 4000 });
  const schliessenMs = await phone.evaluate(() => (window.__tippAt ? Date.now() - window.__tippAt : null));
  await sleep(150);
  const dialogEnde = {
    fbMs: await phone.evaluate(() => (window.__fbAt && window.__tippAt ? window.__fbAt - window.__tippAt : null)),
    vib: await phone.evaluate(() => window.__vib - window.__vibVor),
    schliessenMs,
  };
  metrics.dialog.ende = dialogEnde;

  // Erste Aufgabe am TV zeigen (falls eine da ist) – Dialog neu öffnen.
  let aufgabeZeigen = null;
  await phone.evaluate(() => {
    window.__tippAt = 0;
    window.__fbAt = 0;
    window.__vibVor = window.__vib;
  });
  await phone.locator("[data-tvrc-tasks-open]").click();
  await phone.waitForSelector("[data-tvrc-tasks]", { timeout: 4000 });
  await sleep(700);
  const zeigen = phone.locator("[data-tvrc-task-show]");
  if ((await zeigen.count()) > 0 && (await zeigen.first().isVisible().catch(() => false))) {
    aufgabeZeigen = await tippe("[data-tvrc-task-show]", "Aufgabe am TV zeigen", { erwarteTv: true });
    await sleep(600);
  }
  // Dialog schließen, falls „am TV zeigen“ ihn nicht schon selbst geschlossen hat.
  if ((await phone.locator("[data-tvrc-tasks]").count()) > 0) {
    await phone.locator("[data-tvrc-tasks-close]").click().catch(() => undefined);
    await sleep(250);
  }
  metrics.dialog.tipps = dialogTipps.map((t) => ({ name: t.name, fbMs: t.fbMs, vib: t.vib, w: t.w, h: t.h }));
  metrics.dialog.aufgabeZeigen = aufgabeZeigen ? { fbMs: aufgabeZeigen.fbMs, tvMs: aufgabeZeigen.tvMs, ziel: aufgabeZeigen.tvZiel } : null;
  check(
    `Wenn ich „Aufgaben“ öffne, dann erscheint der Dialog sofort (${dialogMs} ms) mit Rückmeldung (${dialogStart.fbMs} ms) und Haptik; jeder Knopf im Dialog (${dialogTipps.map((t) => t.name).join(", ")}) zeigt Rückmeldung unter 150 ms, „Schließen“ schließt (${schliessenMs} ms).`,
    dialogStart.fbMs !== null && dialogStart.fbMs < GRENZE_MS && dialogStart.vib >= 1 && dialogMs !== null && dialogMs < WECHSEL_MS &&
      dialogTipps.every((t) => t.okFb && t.okVib && t.okGroesse) &&
      dialogEnde.fbMs !== null && dialogEnde.fbMs < GRENZE_MS && dialogEnde.vib >= 1,
    metrics.dialog,
  );
  if (aufgabeZeigen) {
    check(
      `Wenn ich im Aufgabendialog eine Aufgabe antippe („am TV zeigen“), dann wechselt der TV in unter 300 ms (${aufgabeZeigen.tvMs} ms → ${aufgabeZeigen.tvZiel}).`,
      aufgabeZeigen.okFb && aufgabeZeigen.okVib && aufgabeZeigen.okTv,
      metrics.dialog.aufgabeZeigen,
    );
    await tvAufStart();
    await phone.waitForFunction(() => document.querySelector("[data-tvrc-mirror]")?.getAttribute("data-view") === "start", null, { timeout: 5000 }).catch(() => undefined);
  }
  if (aktionGeprueft) {
    check(
      `Wenn ich auf einer Karte eine Aktion antippe (${aktionGeprueft.name}), dann wechselt der TV in unter 300 ms (${aktionGeprueft.tvMs} ms → ${aktionGeprueft.tvZiel}).`,
      aktionGeprueft.okFb && aktionGeprueft.okVib && aktionGeprueft.okTv,
      aktionGeprueft,
    );
  }

  // ---------------------------------------------------------- Gast-Schalter ---
  const gastVor = await phone.getAttribute("[data-tvrc-guest]", "data-guest-allowed");
  const gast1 = await tippe("[data-tvrc-guest-toggle]", "Gast-Schalter", { erwarteTv: false });
  const gastNach = await waitFor(async () => (await phone.getAttribute("[data-tvrc-guest]", "data-guest-allowed")) !== gastVor, 3000, 50);
  await sleep(300);
  const gast2 = await tippe("[data-tvrc-guest-toggle]", "Gast-Schalter zurück", { erwarteTv: false });
  const gastZurueck = await waitFor(async () => (await phone.getAttribute("[data-tvrc-guest]", "data-guest-allowed")) === gastVor, 3000, 50);
  metrics.gast = { gastVor, gastNach, gastZurueck, gast1, gast2 };
  check(
    `Wenn ich den Gast-Schalter am Handy antippe, dann wechselt der Zustand (${gastVor} → ${gastNach ? "umgeschaltet" : "unverändert"} → ${gastZurueck ? "zurück" : "nicht zurück"}) mit Rückmeldung unter 150 ms (${gast1.fbMs} ms, ${gast2.fbMs} ms) und Haptik.`,
    gastNach && gastZurueck && gast1.okFb && gast1.okVib && gast2.okFb && gast2.okVib && gast1.okGroesse && gast2.okGroesse,
    metrics.gast,
  );

  // ------------------------------------------------------------- Auswertung ---
  const zuKlein = metrics.groessen.filter((g) => g.w < 44 || g.h < 44);
  metrics.groessenGesamt = metrics.groessen.length;
  check(
    `Jeder sichtbare Knopf der Fernbedienung ist mindestens 44 × 44 px groß (${metrics.groessen.length} Messungen in Startansicht, Karte und Aufgabendialog; ${zuKlein.length} zu klein).`,
    metrics.groessen.length >= 8 && zuKlein.length === 0,
    zuKlein.slice(0, 10),
  );
  const falscheFb = metrics.tipps.filter((t) => !t.okFb || !t.okVib || !t.okGroesse);
  const fbWerte = metrics.tipps.map((t) => t.fbMs).filter((v) => v !== null);
  metrics.feedback = { knopfTipps: metrics.tipps.length, maxFbMs: Math.max(...fbWerte), alleMitHaptik: metrics.tipps.every((t) => t.okVib), fehler: falscheFb.map((t) => t.name) };
  check(
    `Jede Berührung auf einem Knopf zeigt in unter 150 ms den gedrückt-Zustand und vibriert (${metrics.tipps.length} Knopf-Tipps, größte Rückmeldung ${metrics.feedback.maxFbMs} ms, alle mit Haptik: ${metrics.feedback.alleMitHaptik ? "ja" : "nein"}).`,
    metrics.tipps.length >= 15 && falscheFb.length === 0,
    metrics.feedback,
  );
  const wechsel = metrics.tipps.filter((t) => t.erwarteTv === true);
  const langsam = wechsel.filter((t) => !t.okTv);
  metrics.tvWechsel = { anzahl: wechsel.length, maxMs: Math.max(...wechsel.map((t) => t.tvMs ?? 9999)), langsam: langsam.map((t) => ({ name: t.name, tvMs: t.tvMs })) };
  check(
    `Der TV-Wechsel bleibt bei jedem Knopf, der den TV steuert, unter 300 ms (${wechsel.length} Wechsel, größter ${metrics.tvWechsel.maxMs} ms).`,
    wechsel.length >= 12 && langsam.length === 0,
    metrics.tvWechsel,
  );

  check(
    "Fernbedienung ohne Seitenfehler auf Handy und TV.",
    pageErrors.length === 0,
    { pageErrors },
  );
  await phone.screenshot({ path: path.join(OUT, "fernbedienung-390x844.png") });
} catch (error) {
  check("Fernbedienung: Lauf ohne Abbruch.", false, { fehler: String(error?.stack ?? error).slice(0, 600) });
} finally {
  await browser?.close().catch(() => undefined);
  await kit.cleanup().catch(() => undefined);
}

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "fernbedienung-weltklasse-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
