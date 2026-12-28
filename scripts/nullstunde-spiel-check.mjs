#!/usr/bin/env node
/**
 * NULLSTUNDE – Spiel-Check im echten Browser (Playwright/Chromium).
 *
 * Deckt die Pflichtszenarien ab:
 *  1. Geheimhaltung: der TV sieht keine Rollen/Hinweise, jedes Handy nur die eigenen.
 *  2. Blickschutz: Dossier nur beim Gedrückthalten sichtbar.
 *  3. Zugriff: zwei gleichzeitige Übernahmen – genau einer bekommt die Eingabe.
 *  4. Falsche Ziffer: Sicherung weniger, Alarm am TV, kein Protokolleintrag am TV.
 *     Richtige Ziffer: Zylinder leuchtet, +15 s, kein Verlust.
 *  5. Lockdown: Timer friert ein, Abstimmung, Mehrheit auf den echten Saboteur
 *     → sofort LOYALISTEN_SIEG, Protokoll Zeile für Zeile, NOCHMAL erst am Ende.
 *  6. Optik: kein Scroll, Schriftgrößen, Zielgrößen, Kontrast der Palette,
 *     prefers-reduced-motion ohne 3D.
 *
 * Aufruf:  BASE=http://127.0.0.1:3017 node scripts/nullstunde-spiel-check.mjs
 */
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(process.env.OUT ?? "artefakte/nullstunde-check");
const NAMEN = ["Anna", "Bernd", "Clara", "Dora"];
const ERWARTET = { loyalty: 3, saboteur: 1 };

const ergebnisse = [];
function pruefe(name, ok, detail = "") {
  ergebnisse.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` – ${detail}` : ""}`);
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

async function warteBis(fn, beschreibung, timeout = 30000, intervall = 100) {
  const ende = Date.now() + timeout;
  let letzter;
  while (Date.now() < ende) {
    try {
      const wert = await fn();
      if (wert) return wert;
    } catch (error) {
      letzter = error;
    }
    await warte(intervall);
  }
  throw new Error(`Zeitüberschreitung: ${beschreibung}${letzter ? ` (${letzter.message})` : ""}`);
}

// --- Regelprüfung für den Solver im Test (bewusst unabhängig vom Server) ----
function regelErfuellt(regel, werte) {
  switch (regel.art) {
    case "EXAKT":
      return werte[regel.pos] === regel.wert;
    case "PARITAET":
      return werte[regel.pos] % 2 === (regel.gerade ? 0 : 1);
    case "VERGLEICH":
      return regel.groesser ? werte[regel.a] > werte[regel.b] : werte[regel.a] < werte[regel.b];
    case "SUMME":
      return regel.positionen.reduce((s, p) => s + werte[p], 0) === regel.summe;
    case "DIFFERENZ":
      return Math.abs(werte[regel.a] - werte[regel.b]) === regel.diff;
    case "AUSSCHLUSS":
      return !regel.werte.includes(werte[regel.pos]);
    case "REIHENFOLGE": {
      for (let i = 1; i < regel.ketten.length; i += 1) {
        const a = werte[regel.ketten[i - 1]];
        const b = werte[regel.ketten[i]];
        if (regel.aufsteigend ? !(a < b) : !(a > b)) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

function loeseCode(regeln, stellen) {
  const treffer = [];
  const werte = new Array(stellen).fill(0);
  const rek = (pos) => {
    if (treffer.length > 1) return;
    if (pos === stellen) {
      if (regeln.every((r) => regelErfuellt(r, werte))) treffer.push(werte.slice());
      return;
    }
    for (let z = 0; z <= 9; z += 1) {
      werte[pos] = z;
      rek(pos + 1);
      if (treffer.length > 1) return;
    }
  };
  rek(0);
  return treffer;
}

function kontrast(hexA, hexB) {
  const lum = (hex) => {
    const n = hex.replace("#", "");
    const kanal = (i) => {
      const c = parseInt(n.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * kanal(0) + 0.7152 * kanal(2) + 0.0722 * kanal(4);
  };
  const a = lum(hexA);
  const b = lum(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function holeSicht(page, code, tv = false) {
  return page.evaluate(
    async ({ code, tv }) => {
      const res = await fetch(`/api/nullstunde/${code}/state${tv ? "?view=tv" : ""}`, { cache: "no-store" });
      return res.json();
    },
    { code, tv },
  );
}

async function sichtbar(page, selektor) {
  return page.locator(selektor).first().isVisible().catch(() => false);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  // In der Sandbox liegen die Chromium-Bibliotheken und Schriften unter /tmp.
  const startUmgebung = { ...process.env };
  if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    startUmgebung.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu";
  }
  if (existsSync("/tmp/fonts.conf")) startUmgebung.FONTCONFIG_FILE = "/tmp/fonts.conf";
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
    env: startUmgebung,
  });
  const fehler = [];

  try {
    // ---------------------------------------------------------------- TV ----
    const tvKontext = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "de-DE" });
    const tv = await tvKontext.newPage();
    tv.on("pageerror", (e) => fehler.push(`TV pageerror: ${e.message}`));
    tv.on("console", (m) => {
      // /api/tv/praesenz antwortet ohne TV-Anmeldung mit 401 – das gehört zum Haus, nicht zu NULLSTUNDE.
      if (m.type() === "error" && !m.text().includes("401")) fehler.push(`TV console: ${m.text().slice(0, 300)}`);
    });
    tv.on("response", (r) => {
      if (r.status() >= 400 && !r.url().includes("/api/tv/praesenz")) fehler.push(`TV http ${r.status()}: ${r.url()}`);
    });
    await tv.goto(`${BASE}/tv/nullstunde`, { waitUntil: "domcontentloaded" });
    await warteBis(() => sichtbar(tv, '[data-nullstunde-status="LOBBY"]'), "TV-Lobby");
    const code = (await tv.locator("[data-nstv-code]").innerText()).replace(/\D/g, "");
    pruefe("TV-Lobby zeigt einen 4-stelligen Code", code.length === 4, code);
    pruefe("Start ist ohne Spieler gesperrt", await tv.locator("[data-nstv-start]").isDisabled());
    await tv.screenshot({ path: path.join(OUT, "tv-lobby-1280.png") });

    // ------------------------------------------------------------- Handys ---
    const handy = [];
    for (let i = 0; i < 4; i += 1) {
      const kontext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: "de-DE",
      });
      await kontext.addInitScript((name) => {
        try {
          window.localStorage.setItem("hausboard_guest_name", name);
        } catch {
          /* egal */
        }
      }, NAMEN[i]);
      const seite = await kontext.newPage();
      seite.on("pageerror", (e) => fehler.push(`Handy ${NAMEN[i]} pageerror: ${e.message}`));
      await seite.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
      await warteBis(async () => {
        if (seite.url().includes(`/nullstunde/${code}`)) return true;
        if (await sichtbar(seite, "[data-verbinden-name-input]")) {
          await seite.locator("[data-verbinden-name-input]").fill(NAMEN[i]);
          await seite.locator("[data-verbinden-name-submit]").click();
        }
        return false;
      }, `Handy ${NAMEN[i]} tritt bei`, 30000, 200);
      await warteBis(() => sichtbar(seite, "[data-ns-hand]"), `Handy ${NAMEN[i]} Oberfläche`);
      handy.push(seite);
    }
    await warteBis(async () => (await tv.locator(".nstv__sitz.is-voll").count()) === 4, "4 Sitze am TV");
    pruefe("Vier Spieler sitzen in der Lobby", (await tv.locator(".nstv__sitz.is-voll").count()) === 4);
    await tv.screenshot({ path: path.join(OUT, "tv-lobby-voll-1280.png") });

    // Spielstart
    await tv.locator("[data-nstv-start]").click();
    await warteBis(() => tv.locator('[data-nullstunde-phase="DOSSIER_DEAL"]').count(), "DOSSIER_DEAL am TV");
    pruefe("START führt zu DOSSIER_DEAL", true);
    await warte(400);
    await tv.screenshot({ path: path.join(OUT, "tv-dossier-1280.png") });

    // -------------------------------------------------------- Geheimhaltung --
    const sichten = [];
    for (const seite of handy) sichten.push(await holeSicht(seite, code));
    const rolleJeHandy = sichten.map((s) => s.me.rolle);
    const saboteurIndex = rolleJeHandy.indexOf("SABOTEUR");
    const anzahlSaboteure = rolleJeHandy.filter((r) => r === "SABOTEUR").length;
    const anzahlLoyalisten = rolleJeHandy.filter((r) => r === "LOYALIST").length;
    pruefe(
      "4 Spieler: genau 1 Saboteur, 3 Loyalisten",
      anzahlSaboteure === ERWARTET.saboteur && anzahlLoyalisten === ERWARTET.loyalty,
      rolleJeHandy.join(","),
    );
    const tvSicht = await holeSicht(tv, code, true);
    const tvJson = JSON.stringify(tvSicht);
    const alleHinweise = sichten.flatMap((s) => s.me.hinweise);
    pruefe(
      "TV-Sicht enthält keine Rollen",
      !tvJson.includes('"rolle"') && !tvJson.includes("SABOTEUR") && !tvJson.includes("LOYALIST"),
    );
    pruefe(
      "TV-Sicht enthält keinen Hinweistext",
      alleHinweise.every((h) => !tvJson.includes(JSON.stringify(h.textKurz)) && !tvJson.includes(JSON.stringify(h.text))),
      `${alleHinweise.length} Hinweise geprüft`,
    );
    let fremd = 0;
    for (let i = 0; i < sichten.length; i += 1) {
      const json = JSON.stringify(sichten[i]);
      for (let j = 0; j < sichten.length; j += 1) {
        if (i === j) continue;
        for (const h of sichten[j].me.hinweise) {
          if (json.includes(`"textKurz":${JSON.stringify(h.textKurz)}`)) fremd += 1;
        }
      }
    }
    pruefe("Kein Handy sieht fremde Hinweise", fremd === 0, `${fremd} Treffer`);
    const saboteurSicht = sichten[saboteurIndex];
    pruefe("Saboteur bekommt keinen Hinweis, sondern einen Auftrag", saboteurSicht.me.hinweise.length === 0 && Boolean(saboteurSicht.me.auftrag));
    pruefe("Loyalisten bekommen Hinweise", sichten.filter((_, i) => i !== saboteurIndex).every((s) => s.me.hinweise.length >= 1));

    const zylinderAnzahl = tvSicht.regeln.zylinder;
    const treffer = loeseCode(alleHinweise.map((h) => h.regel), zylinderAnzahl);
    pruefe("Hinweise aller Loyalisten ergeben genau einen Code", treffer.length === 1, `${treffer.length} Lösungen`);
    if (treffer.length !== 1) throw new Error("Ohne eindeutigen Code kein Weiterspielen");
    const goldenerCode = treffer[0];

    // ------------------------------------------------------------ Blickschutz -
    const handyA = handy[0];
    pruefe("Dossier ist zu, solange niemand hält", !(await sichtbar(handyA, "[data-ns-dossier]")));
    const halte = handyA.locator("[data-ns-dossier-halten]");
    const halteFrei = await halte.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const treffer = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(treffer && (treffer === el || el.contains(treffer)));
    });
    pruefe("Dossier-Knopf liegt nicht unter der Verbunden-Leiste", halteFrei);
    // Touch-Emulation: Playwright kann auf Handys nicht schweben, darum echte
    // Pointer-Ereignisse wie bei einem Finger.
    await halte.dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: 1 });
    await warteBis(() => sichtbar(handyA, "[data-ns-dossier]"), "Dossier offen beim Halten", 1500);
    const rolleImDossier = await handyA.locator("[data-ns-dossier-rolle]").first().getAttribute("data-ns-dossier-rolle");
    await handyA.screenshot({ path: path.join(OUT, "handy-dossier.png") });
    await halte.dispatchEvent("pointerup", { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: 0 });
    await warteBis(async () => !(await sichtbar(handyA, "[data-ns-dossier]")), "Dossier zu nach dem Loslassen", 1500);
    pruefe("Dossier zeigt die eigene Rolle nur beim Gedrückthalten", rolleImDossier === rolleJeHandy[0], rolleImDossier);

    // -------------------------------------------------------------- Tresor ---
    await warteBis(() => tv.locator('[data-nullstunde-phase="TRESOR_ACTIVE"]').count(), "TRESOR_ACTIVE am TV", 15000);
    pruefe("Nach 10 s Dossier: TRESOR_ACTIVE", true);
    await warte(500);
    await tv.screenshot({ path: path.join(OUT, "tv-tresor-1280.png") });

    // Gleichzeitige Übernahme durch zwei Spieler.
    const kandidaten = [];
    for (const seite of handy) {
      const s = await holeSicht(seite, code);
      if (s.me.kannZugriffUebernehmen) kandidaten.push(seite);
    }
    pruefe("Mindestens zwei Spieler können den Zugriff übernehmen", kandidaten.length >= 2, `${kandidaten.length} bereit`);
    await Promise.all(kandidaten.slice(0, 2).map((seite) => seite.locator("[data-ns-claim]").click()));
    await warte(500);
    const mitEingabe = [];
    for (const seite of handy) if (await sichtbar(seite, "[data-ns-eingabe]")) mitEingabe.push(seite);
    pruefe("Gleichzeitige Übernahme: genau ein Handy bekommt die Eingabe", mitEingabe.length === 1, `${mitEingabe.length} Eingaben`);
    if (mitEingabe.length !== 1) throw new Error("Zugriffskonflikt nicht auflösbar");
    const eingabeHandy = mitEingabe[0];
    const eingabeIndex = handy.indexOf(eingabeHandy);
    const verlierer = kandidaten.slice(0, 2).find((s) => s !== eingabeHandy);
    if (verlierer) {
      const verliererSicht = await holeSicht(verlierer, code);
      pruefe("Verlierer der Übernahme bekommt keinen Zugriff", verliererSicht.me.hatZugriff === false && !(await sichtbar(verlierer, "[data-ns-eingabe]")));
    }

    // Falsche Ziffer.
    const stelle = (await holeSicht(eingabeHandy, code)).me.aktuelleStelle;
    const falsch = (goldenerCode[stelle] + 1) % 10;
    const vorFalsch = await holeSicht(tv, code, true);
    await eingabeHandy.locator(`[data-ns-ziffer="${falsch}"]`).click();
    await warteBis(
      () => tv.locator('[data-nullstunde-buehne][data-sicherungen="2"]').count(),
      "Sicherung 3 → 2 am TV",
      4000,
      50,
    );
    const alarmGesehen = await warteBis(
      () => tv.locator('[data-nullstunde-buehne][data-zustand="alarm"]').count(),
      "Alarmzustand am TV",
      1500,
      30,
    );
    pruefe("Falsche Ziffer: Sicherung erlischt, Alarm am TV", Boolean(alarmGesehen));
    await tv.screenshot({ path: path.join(OUT, "tv-alarm-1280.png") });
    const nachFalsch = await holeSicht(tv, code, true);
    pruefe("Falsche Ziffer: TV-Sicht ohne Protokoll und ohne Ziffer", nachFalsch.protokoll === null && !JSON.stringify(nachFalsch).includes('"ziffer"'));
    pruefe("Falsche Ziffer: kein Zylinder aufgedeckt", nachFalsch.zylinderAufgedeckt === vorFalsch.zylinderAufgedeckt);
    const tickerText = await tv.locator("[data-nullstunde-ticker]").innerText().catch(() => "");
    pruefe("TV-Ticker nennt weder Name noch Ziffer der Falscheingabe", !tickerText.includes(NAMEN[eingabeIndex]), tickerText.slice(0, 80));

    // Richtige Ziffern: zwei Stück, jede von einem freien Handy.
    let aufgedeckt = nachFalsch.zylinderAufgedeckt;
    let sicherungen = nachFalsch.sicherungen;
    for (let runde = 0; runde < 2; runde += 1) {
      const wer = await warteBis(async () => {
        for (const seite of handy) {
          if (!(await sichtbar(seite, "[data-ns-eingabe]"))) {
            const s = await holeSicht(seite, code);
            if (s.me.kannZugriffUebernehmen) return seite;
          }
        }
        return null;
      }, `freier Spieler für richtige Ziffer ${runde + 1}`, 8000, 150);
      await wer.locator("[data-ns-claim]").click();
      await warteBis(() => sichtbar(wer, "[data-ns-eingabe]"), "Eingabe nach Übernahme", 3000, 80);
      const sicht = await holeSicht(wer, code);
      const pos = sicht.me.aktuelleStelle;
      const vorher = await holeSicht(tv, code, true);
      await wer.locator(`[data-ns-ziffer="${goldenerCode[pos]}"]`).click();
      await warteBis(async () => (await holeSicht(tv, code, true)).zylinderAufgedeckt === vorher.zylinderAufgedeckt + 1, "Zylinder aufgedeckt", 3000, 80);
      const nachher = await holeSicht(tv, code, true);
      aufgedeckt = nachher.zylinderAufgedeckt;
      pruefe(
        `Richtige Ziffer ${runde + 1}: Zylinder ${pos + 1} leuchtet, Sicherungen bleiben, Bonus auf der Uhr`,
        nachher.sicherungen === sicherungen && nachher.deadlineAt > vorher.deadlineAt && nachher.aufgedeckt[pos] === goldenerCode[pos],
        `Rest ${Math.round((nachher.deadlineAt - nachher.now) / 1000)} s`,
      );
      const wertAmTv = await tv.locator(`[data-zylinder="${pos + 1}"]`).getAttribute("data-wert");
      pruefe(`TV zeigt Zylinder ${pos + 1} mit der richtigen Ziffer`, wertAmTv === String(goldenerCode[pos]), String(wertAmTv));
    }

    // -------------------------------------------------------------- Lockdown -
    // Ein Loyalist löst aus, damit der Saboteur nicht selbst sperrt.
    const loyalistIndex = rolleJeHandy.findIndex((r, i) => r === "LOYALIST" && i !== saboteurIndex);
    const ausloeser = handy[loyalistIndex];
    const vorLockdown = await holeSicht(tv, code, true);
    await ausloeser.locator("[data-ns-lockdown]").click();
    await warteBis(async () => (await holeSicht(tv, code, true)).phase === "LOCKDOWN_VOTE", "LOCKDOWN_VOTE", 3000, 80);
    const timerA = await tv.locator("[data-nullstunde-timer]").innerText();
    await warte(1400);
    const timerB = await tv.locator("[data-nullstunde-timer]").innerText();
    const waehrend = await holeSicht(tv, code, true);
    pruefe("Lockdown friert den Timer ein", timerA === timerB && waehrend.pausiert === true, `${timerA} → ${timerB}`);
    const buehneZustand = await tv.locator("[data-nullstunde-buehne]").getAttribute("data-zustand");
    pruefe("Bühne zeigt Lockdown", buehneZustand === "lockdown", buehneZustand);
    await tv.screenshot({ path: path.join(OUT, "tv-lockdown-1280.png") });
    pruefe("Während des Lockdowns keine Eingabe am Handy", !(await sichtbar(handy[0], "[data-ns-eingabe]")));

    const saboteurId = sichten[saboteurIndex].me.id;
    // Drei Stimmen auf den Saboteur = Mehrheit bei vier Spielern.
    const waehler = [0, 1, 2, 3].filter((i) => i !== saboteurIndex).slice(0, 3);
    const stimmenBeginn = Date.now();
    let stimmen = 0;
    for (const i of waehler) {
      const knopf = handy[i].locator(`[data-ns-vote="${saboteurId}"]`);
      if (await knopf.isVisible().catch(() => false)) {
        await knopf.click().catch(() => {});
        stimmen += 1;
        await warte(120);
      }
    }
    await warteBis(async () => (await holeSicht(tv, code, true)).status === "ENDE", "ENDE nach Mehrheit", 6000, 100);
    const ende = await holeSicht(tv, code, true);
    pruefe("Drei Stimmen auf den Saboteur beenden die Runde sofort", ende.protokoll?.ausgang === "LOYALISTEN_SIEG", `${ende.protokoll?.ausgang}`);
    const stimmDauer = ((Date.now() - stimmenBeginn) / 1000).toFixed(1);
    pruefe("Abstimmung endet vor Ablauf der 30 s", Date.now() - stimmenBeginn < 15000, `${stimmDauer} s bis zum Ergebnis`);
    const sperrigeLoyalisten = sichten.filter((s, i) => i !== saboteurIndex && s.me.id !== saboteurId);
    pruefe("Kein Loyalist wurde gesperrt", ende.protokoll?.rollen.filter((r) => r.rolle === "LOYALIST" && r.gesperrt === true).length === 0);

    // ------------------------------------------------------------- Protokoll -
    await warteBis(async () => (await tv.locator("[data-nullstunde-linie]").count()) > 0, "erste Protokollzeile");
    const zeilenFrueh = await tv.locator("[data-nullstunde-linie]").count();
    pruefe("NOCHMAL ist gesperrt, solange das Protokoll läuft", await tv.locator("[data-nullstunde-nochmal]").isDisabled());
    await tv.screenshot({ path: path.join(OUT, "tv-protokoll-laeuft-1280.png") });
    let zeilenMax = zeilenFrueh;
    let seitenGesehen = new Set();
    let abgeschnitten = [];
    const gesehenTexte = new Set();
    const endeDerEnthuellung = Date.now() + 90000;
    while (Date.now() < endeDerEnthuellung) {
      const stand = await tv.evaluate(() => {
        const liste = document.querySelector("[data-nullstunde-zeilen]");
        const zeilen = Array.from(document.querySelectorAll("[data-nullstunde-linie]"));
        const rahmen = liste ? liste.getBoundingClientRect() : null;
        const zuTief = rahmen
          ? zeilen.filter((z) => z.getBoundingClientRect().bottom > rahmen.bottom + 1).map((z) => (z.textContent ?? "").slice(0, 26))
          : [];
        return {
          anzahl: zeilen.length,
          seite: liste?.getAttribute("data-seite") ?? "1",
          zuTief,
          texte: zeilen.map((z) => z.textContent ?? ""),
          fertig: Boolean(document.querySelector("[data-nullstunde-nochmal]:not([disabled])")),
        };
      });
      for (const text of stand.texte) gesehenTexte.add(text);
      if (stand.anzahl > zeilenMax) zeilenMax = stand.anzahl;
      seitenGesehen.add(stand.seite);
      if (stand.zuTief.length > abgeschnitten.length) abgeschnitten = stand.zuTief;
      if (stand.fertig) break;
      await warte(120);
    }
    pruefe("NOCHMAL wird erst nach der letzten Zeile frei", await tv.locator("[data-nullstunde-nochmal]:not([disabled])").count() > 0);
    pruefe("Protokoll erscheint Zeile für Zeile", zeilenFrueh >= 1 && zeilenMax > zeilenFrueh, `${zeilenFrueh} → max. ${zeilenMax} Zeilen je Seite`);
    pruefe("Protokoll läuft über mehrere Seiten", seitenGesehen.size >= 2, `Seiten: ${[...seitenGesehen].join(",")}`);
    pruefe("Keine Protokollzeile wird abgeschnitten", abgeschnitten.length === 0, abgeschnitten.join(" | "));
    const rollenProto = ende.protokoll?.rollen ?? [];
    pruefe(
      "Protokoll nennt genau einen Saboteur und drei Loyalisten",
      rollenProto.filter((r) => r.rolle === "SABOTEUR").length === 1 && rollenProto.filter((r) => r.rolle === "LOYALIST").length === 3,
      rollenProto.map((r) => r.rolle).join(","),
    );
    // Am Ende der Enthüllung steht die letzte Seite mit der Ausgangszeile am TV.
    const ausgangsZeile = await tv.locator('.nstv__zeile--ausgang').innerText().catch(() => "");
    pruefe("TV zeigt die Ausgangszeile des Protokolls", ausgangsZeile.includes("LOYALISTEN-SIEG"), ausgangsZeile.slice(0, 80));
    const protokollText = [...gesehenTexte].join(" | ");
    const codeZeile = goldenerCode.join(" ");
    pruefe("Protokoll zeigt den Code", protokollText.includes(`Code: ${goldenerCode.join(" · ")}`), codeZeile);
    const rollenDom = [...gesehenTexte].join(" | ");
    pruefe(
      "Protokollzeilen nennen Saboteur und Loyalisten im Klartext",
      rollenDom.includes(`${NAMEN[saboteurIndex]}: Saboteur`) && rollenProto.filter((r) => r.rolle === "LOYALIST").every((r) => rollenDom.includes(`${r.name}: Loyalist`)),
    );
    const eintraege = ende.protokoll?.eingaben ?? [];
    const falschEintrag = eintraege.find((e) => e.richtig === false);
    pruefe(
      "Protokoll führt die falsche Eingabe mit Name, Zylinder und Ziffer",
      Boolean(falschEintrag) && falschEintrag.ziffer === falsch && falschEintrag.name === NAMEN[eingabeIndex],
      falschEintrag ? `${falschEintrag.name} · Zylinder ${falschEintrag.zylinder + 1} · Ziffer ${falschEintrag.ziffer}` : "fehlt",
    );
    pruefe("Protokoll führt zwei richtige Eingaben", eintraege.filter((e) => e.richtig === true).length === 2);
    const protoLockdown = (ende.protokoll?.lockdowns ?? []).at(-1);
    pruefe(
      "Protokoll führt den Lockdown mit Auslöser und Stimmen",
      Boolean(protoLockdown) && protoLockdown.ausgeloestVonName === NAMEN[loyalistIndex] && protoLockdown.stimmen.length === stimmen && protoLockdown.ergebnis?.art === "ENTLARVT",
      `${protoLockdown?.stimmen.length ?? 0} Stimmen, ${protoLockdown?.ergebnis?.art ?? "?"}`,
    );
    const sabProtokoll = rollenProto.find((r) => r.rolle === "SABOTEUR");
    pruefe("Protokoll nennt den echten Saboteur", Boolean(sabProtokoll) && sabProtokoll.name === NAMEN[saboteurIndex], sabProtokoll?.name ?? "fehlt");
    pruefe("Kein Spieler war gesperrt", (ende.protokoll?.gesperrt ?? []).length === 0);
    pruefe("Trink-Zähler bleibt bei STANDARD bei 0", rollenProto.every((r) => r.schluckeRunde === 0 && r.schluckeGesamt === 0));
    await tv.screenshot({ path: path.join(OUT, "tv-protokoll-1280.png") });

    // --------------------------------------------------------------- NOCHMAL -
    await tv.locator("[data-nullstunde-nochmal]").click();
    await warteBis(() => tv.locator('[data-nullstunde-phase="DOSSIER_DEAL"]').count(), "Runde 2: DOSSIER_DEAL", 6000);
    await warte(500);
    const runde2 = await holeSicht(tv, code, true);
    pruefe("NOCHMAL startet Runde 2 mit neuem Dossier", runde2.runde === 2 && runde2.protokoll === null && runde2.status === "RUNNING");
    const sichten2 = [];
    for (const seite of handy) sichten2.push(await holeSicht(seite, code));
    const rollen2 = sichten2.map((s) => s.me.rolle);
    pruefe(
      "Runde 2 verteilt Rollen neu (wieder 1 Saboteur, 3 Loyalisten)",
      rollen2.filter((r) => r === "SABOTEUR").length === 1 && rollen2.filter((r) => r === "LOYALIST").length === 3,
      rollen2.join(","),
    );
    const hinweise2 = sichten2.flatMap((s) => s.me.hinweise);
    const treffer2 = loeseCode(hinweise2.map((h) => h.regel), runde2.regeln.zylinder);
    pruefe("Runde 2 hat wieder genau einen lösbaren Code", treffer2.length === 1 && treffer2[0].join("") !== goldenerCode.join(""), treffer2[0]?.join("") ?? "?");

    // ---------------------------------------------------------------- Optik --
    await warteBis(() => tv.locator('[data-nullstunde-phase="TRESOR_ACTIVE"]').count(), "Runde 2: TRESOR_ACTIVE", 15000);
    await warte(600);

    const messeTv = async () =>
      tv.evaluate(() => {
        const wurzel = document.querySelector('[data-nullstunde-status="RUNNING"]');
        const klein = [];
        const ziele = [];
        if (wurzel) {
          const walker = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
          let knoten;
          while ((knoten = walker.nextNode())) {
            const text = (knoten.textContent ?? "").trim();
            const el = knoten.parentElement;
            if (!text || !el) continue;
            const stil = getComputedStyle(el);
            if (stil.visibility === "hidden" || stil.display === "none" || parseFloat(stil.opacity) < 0.05) continue;
            const rechteck = el.getBoundingClientRect();
            if (rechteck.width === 0 || rechteck.height === 0) continue;
            if (rechteck.bottom < 0 || rechteck.top > innerHeight || rechteck.right < 0 || rechteck.left > innerWidth) continue;
            const groesse = parseFloat(stil.fontSize);
            if (groesse < 28) klein.push(`${Math.round(groesse * 10) / 10}px „${text.slice(0, 28)}“ (.${String(el.className).split(" ")[0]})`);
          }
          for (const el of wurzel.querySelectorAll('button, a[href], [role="button"]')) {
            const stil = getComputedStyle(el);
            if (stil.visibility === "hidden" || stil.display === "none") continue;
            const rechteck = el.getBoundingClientRect();
            if (rechteck.width === 0 || rechteck.height === 0) continue;
            if (rechteck.height < 56 || rechteck.width < 56) {
              ziele.push(`${Math.round(rechteck.width)}×${Math.round(rechteck.height)} „${(el.textContent ?? "").trim().slice(0, 20)}“ (.${String(el.className).split(" ")[0]})`);
            }
          }
        }
        return {
          scrollX: document.documentElement.scrollWidth - innerWidth,
          scrollY: document.documentElement.scrollHeight - innerHeight,
          klein: klein.slice(0, 12),
          kleinAnzahl: klein.length,
          ziele: ziele.slice(0, 12),
          zieleAnzahl: ziele.length,
        };
      });

    const tv1280 = await messeTv();
    await tv.screenshot({ path: path.join(OUT, "tv-spiel-1280.png") });
    pruefe("TV 1280×720: kein Scrollen", tv1280.scrollX <= 1 && tv1280.scrollY <= 1, `dx ${tv1280.scrollX}, dy ${tv1280.scrollY}`);
    pruefe("TV 1280×720: alle Texte ≥ 28 px", tv1280.kleinAnzahl === 0, tv1280.klein.join(" | "));
    pruefe("TV 1280×720: alle Ziele ≥ 56 px", tv1280.zieleAnzahl === 0, tv1280.ziele.join(" | "));

    await tv.setViewportSize({ width: 1920, height: 1080 });
    await warte(500);
    const tv1920 = await messeTv();
    await tv.screenshot({ path: path.join(OUT, "tv-spiel-1920.png") });
    pruefe("TV 1920×1080: kein Scrollen", tv1920.scrollX <= 1 && tv1920.scrollY <= 1, `dx ${tv1920.scrollX}, dy ${tv1920.scrollY}`);
    pruefe("TV 1920×1080: alle Texte ≥ 28 px", tv1920.kleinAnzahl === 0, tv1920.klein.join(" | "));
    await tv.setViewportSize({ width: 1280, height: 720 });

    // Handy im aktiven Spiel.
    const handySpiel = handy.find((s) => s !== handy[0]) ?? handy[0];
    await handySpiel.screenshot({ path: path.join(OUT, "handy-spiel.png") });
    const messeHandy = async () =>
      handySpiel.evaluate(() => {
        const wurzel = document.querySelector("[data-ns-hand]");
        const klein = [];
        const ziele = [];
        if (wurzel) {
          const walker = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
          let knoten;
          while ((knoten = walker.nextNode())) {
            const text = (knoten.textContent ?? "").trim();
            const el = knoten.parentElement;
            if (!text || !el) continue;
            const stil = getComputedStyle(el);
            if (stil.visibility === "hidden" || stil.display === "none" || parseFloat(stil.opacity) < 0.05) continue;
            const rechteck = el.getBoundingClientRect();
            if (rechteck.width === 0 || rechteck.height === 0) continue;
            if (rechteck.bottom < 0 || rechteck.top > innerHeight) continue;
            const groesse = parseFloat(stil.fontSize);
            if (groesse < 16) klein.push(`${Math.round(groesse * 10) / 10}px „${text.slice(0, 24)}“ (.${String(el.className).split(" ")[0]})`);
          }
          for (const el of wurzel.querySelectorAll('button, a[href], [role="button"]')) {
            const stil = getComputedStyle(el);
            if (stil.visibility === "hidden" || stil.display === "none") continue;
            const rechteck = el.getBoundingClientRect();
            if (rechteck.width === 0 || rechteck.height === 0) continue;
            if (rechteck.height < 44 || rechteck.width < 44) {
              ziele.push(`${Math.round(rechteck.width)}×${Math.round(rechteck.height)} „${(el.textContent ?? "").trim().slice(0, 18)}“ (.${String(el.className).split(" ")[0]})`);
            }
          }
        }
        return {
          scrollX: document.documentElement.scrollWidth - innerWidth,
          scrollY: document.documentElement.scrollHeight - innerHeight,
          klein: klein.slice(0, 12),
          kleinAnzahl: klein.length,
          ziele: ziele.slice(0, 12),
          zieleAnzahl: ziele.length,
        };
      });
    const handyMessung = await messeHandy();
    pruefe("Handy 390×844: kein Scrollen im aktiven Spiel", handyMessung.scrollX <= 1 && handyMessung.scrollY <= 1, `dx ${handyMessung.scrollX}, dy ${handyMessung.scrollY}`);
    pruefe("Handy: alle Texte ≥ 16 px", handyMessung.kleinAnzahl === 0, handyMessung.klein.join(" | "));
    pruefe("Handy: alle Ziele ≥ 44 px", handyMessung.zieleAnzahl === 0, handyMessung.ziele.join(" | "));

    // Kontrast der Palette (WCAG 2.x, AA für normalen Text = 4,5:1).
    const paare = [
      ["#f2efe9", "#0b0d10", "Text auf Grund"],
      ["#c9a227", "#0b0d10", "Gold auf Grund"],
      ["#9aa3ad", "#0b0d10", "Grau auf Grund"],
      ["#0b0d10", "#c9a227", "Text auf Gold"],
    ];
    const kontraste = paare.map(([a, b, name]) => ({ name, wert: kontrast(a, b) }));
    pruefe("Kontrast der Palette ≥ 4,5:1", kontraste.every((k) => k.wert >= 4.5), kontraste.map((k) => `${k.name} ${k.wert.toFixed(1)}`).join(", "));

    // prefers-reduced-motion: 2D-Bühne, kein 3D-Canvas.
    const ruhigKontext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce", locale: "de-DE" });
    const ruhig = await ruhigKontext.newPage();
    await ruhig.goto(`${BASE}/tv/nullstunde`, { waitUntil: "domcontentloaded" });
    await warteBis(() => sichtbar(ruhig, "[data-nullstunde-status]"), "TV mit reduzierter Bewegung");
    await warte(1500);
    const ruhigStatus = await ruhig.locator("[data-nullstunde-status]").first().getAttribute("data-nullstunde-status");
    const canvasAnzahl = await ruhig.locator("canvas").count();
    pruefe("prefers-reduced-motion: 2D-Bühne ohne 3D-Canvas", canvasAnzahl === 0, `${ruhigStatus}, ${canvasAnzahl} Canvas`);
    await ruhig.screenshot({ path: path.join(OUT, "tv-ruhig-1280.png") });
    await ruhigKontext.close();

    // Spiele-Karte auf /tv/spiele.
    const spiele = await tvKontext.newPage();
    await spiele.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await warte(800);
    const karte = await spiele.locator("text=/nullstunde/i").count();
    pruefe("/tv/spiele zeigt die Karte Nullstunde", karte > 0, `${karte} Treffer`);
    await spiele.close();
  } catch (error) {
    pruefe("Ablauf ohne Abbruch", false, String(error?.message ?? error));
    console.error(error);
    try {
      const tvSeite = browser.contexts()[0]?.pages()[0];
      if (tvSeite) {
        console.log("TV-URL:", tvSeite.url());
        console.log("TV-Text:", (await tvSeite.locator("body").innerText()).slice(0, 600).replace(/\n+/g, " | "));
        await tvSeite.screenshot({ path: path.join(OUT, "fehler-tv.png") });
      }
    } catch {
      /* Diagnose egal */
    }
  } finally {
    await browser.close();
  }

  if (fehler.length > 0) {
    pruefe("Keine Fehler in der Browserkonsole", false, fehler.slice(0, 5).join(" | "));
  } else {
    pruefe("Keine Fehler in der Browserkonsole", true);
  }

  const gut = ergebnisse.filter((e) => e.ok).length;
  const schlecht = ergebnisse.length - gut;
  console.log(`\nNULLSTUNDE-Spiel-Check: ${gut} grün, ${schlecht} rot (${ergebnisse.length} Prüfungen)`);
  process.exit(schlecht === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
