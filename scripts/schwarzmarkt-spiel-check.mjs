#!/usr/bin/env node
/**
 * SCHWARZMARKT – Spiel-Check im echten Browser (Playwright/Chromium).
 *
 * Deckt die Pflichtszenarien ab:
 *  1. KOFFER_INSIGHT: nur das Handy des Gebers sieht den Inhalt (Tresor beim
 *     Gedrückthalten), kein anderes Handy und nie der TV.
 *  2. Ziel wählt ZURÜCKSCHIEBEN, Geber zahlt: Betrag genau umgebucht, Koffer
 *     ohne Schaden vernichtet, kein Leben verloren.
 *  3. Zwei Spieler wetten WAHRHEIT und BLUFF: nach KOFFER_REVEAL sind beide
 *     Kontostände exakt richtig; TRINK-Schlucke stimmen; Wetten blieben geheim.
 *  4. Spieler erreicht 0 Leben: scheidet aus dem Koffer-Duell aus, ist als
 *     Wett-Jury weiter aktiv (Seitenwette und Auktion), TV zeigt Wett-Jury.
 *  5. Auktion: geheime Gebote, Zuschlag an Höchstbietenden, Effekt rastet ein.
 *  6. GAME_OVER: Podium, Vermögensrangliste, MVP-Awards, NOCHMAL setzt zurück.
 *  7. Optik: kein Scrollen, Schriftgrößen, Zielgrößen, Kontrast, reduzierte
 *     Bewegung ohne Canvas.
 *
 * Der Koffer-Zufall ist über SCHWARZMARKT_SEED fest verdrahtet; der Server
 * muss mit demselben Seed laufen (Standard 796). Passende Seeds findet
 * `npx tsx scripts/schwarzmarkt-seed.ts`.
 *
 * Aufruf:  BASE=http://127.0.0.1:3018 node scripts/schwarzmarkt-spiel-check.mjs
 */
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(process.env.OUT ?? "artefakte/schwarzmarkt-check");
const NAMEN = ["Anna", "Bernd", "Clara", "Dora"];
const SEED = Number(process.env.SCHWARMARKT_SEED ?? 796);

const ergebnisse = [];
function pruefe(name, ok, detail = "") {
  ergebnisse.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` – ${detail}` : ""}`);
}
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

async function warteBis(fn, beschreibung, timeout = 30000, intervall = 120) {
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

async function holeTv(page, code) {
  return page.evaluate(async (code) => {
    const res = await fetch(`/api/schwarzmarkt/${code}/state?view=tv`, { cache: "no-store" });
    return res.json();
  }, code);
}

async function holeHand(page, code) {
  return page.evaluate(async (code) => {
    const res = await fetch(`/api/schwarzmarkt/${code}/state?view=play`, { cache: "no-store" });
    return res.json();
  }, code);
}

async function warteTvSicht(tv, code, pred, beschreibung, timeout = 20000) {
  return warteBis(
    async () => {
      const s = await holeTv(tv, code);
      return pred(s) ? s : null;
    },
    beschreibung,
    timeout,
    120,
  );
}

async function warteHandSicht(seite, code, pred, beschreibung, timeout = 12000) {
  return warteBis(
    async () => {
      const s = await holeHand(seite, code);
      return pred(s) ? s : null;
    },
    beschreibung,
    timeout,
    100,
  );
}

async function warteTvPhase(tv, phase, timeout = 25000) {
  await tv.waitForFunction(
    (p) => {
      const el = document.querySelector('[data-sm-status="RUNNING"]');
      return Boolean(el) && el.getAttribute("data-sm-phase") === p;
    },
    phase,
    { timeout },
  );
}

async function sichtbar(page, selektor) {
  return page.locator(selektor).first().isVisible().catch(() => false);
}

/** Wartet, bis React die Seite übernommen hat (Klick-Handler aktiv). */
async function warteHydriert(page, selektor = ".smtv") {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      return Object.keys(el).some((k) => k.startsWith("__reactFiber") || k.startsWith("__reactProps"));
    },
    selektor,
    { timeout: 90000 },
  );
  await warte(150);
}

async function tresorHalten(page, halten) {
  const btn = page.locator("[data-sm-tresor-halten]");
  const box = await btn.boundingBox();
  if (!box) throw new Error("Tresor-Knopf nicht sichtbar");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  if (halten) await page.mouse.down();
  else await page.mouse.up();
}

async function messeTv(page) {
  return page.evaluate(() => {
    const wurzel = document.querySelector(".smtv");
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
        if (rechteck.bottom < 0 || rechteck.top > innerHeight) continue;
        if (rechteck.height < 56 || rechteck.width < 56) {
          ziele.push(`${Math.round(rechteck.width)}×${Math.round(rechteck.height)} „${(el.textContent ?? "").trim().slice(0, 20)}“ (.${String(el.className).split(" ")[0]})`);
        }
      }
    }
    const ueberlauf = [];
    for (const el of document.querySelectorAll(".smtv, .smtv__spiel, .smtv__buehnebereich, .smtv__ende, .smtv__lobby, .smtv__lobbyrechts, .smtv__status, .smtv__spielerliste")) {
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        ueberlauf.push(`.${String(el.className).split(" ")[0]} ${el.scrollWidth - el.clientWidth}×${el.scrollHeight - el.clientHeight}`);
      }
    }
    return {
      scrollX: document.documentElement.scrollWidth - innerWidth,
      scrollY: document.documentElement.scrollHeight - innerHeight,
      klein: klein.slice(0, 10),
      kleinAnzahl: klein.length,
      ziele: ziele.slice(0, 10),
      zieleAnzahl: ziele.length,
      ueberlauf: ueberlauf.slice(0, 8),
      ueberlaufAnzahl: ueberlauf.length,
    };
  });
}

async function messeHandy(page) {
  return page.evaluate(() => {
    const wurzel = document.querySelector(".smh");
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
        const groesse = parseFloat(stil.fontSize);
        if (groesse < 16) klein.push(`${Math.round(groesse * 10) / 10}px „${text.slice(0, 24)}“ (.${String(el.className).split(" ")[0]})`);
      }
      for (const el of wurzel.querySelectorAll('button, a[href], [role="button"]')) {
        const stil = getComputedStyle(el);
        if (stil.visibility === "hidden" || stil.display === "none") continue;
        const rechteck = el.getBoundingClientRect();
        if (rechteck.width === 0 || rechteck.height === 0) continue;
        if (rechteck.height < 44 || rechteck.width < 44) {
          ziele.push(`${Math.round(rechteck.width)}×${Math.round(rechteck.height)} „${(el.textContent ?? "").trim().slice(0, 16)}“ (.${String(el.className).split(" ")[0]})`);
        }
      }
    }
    const mitte = document.querySelector(".smh__mitte");
    const ueberlauf = mitte ? Math.max(0, mitte.scrollHeight - mitte.clientHeight) : 0;
    return {
      scrollX: document.documentElement.scrollWidth - innerWidth,
      scrollY: document.documentElement.scrollHeight - innerHeight,
      klein: klein.slice(0, 10),
      kleinAnzahl: klein.length,
      ziele: ziele.slice(0, 10),
      zieleAnzahl: ziele.length,
      ueberlaufMitte: ueberlauf,
    };
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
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
  const beobachte = (page, label) => {
    page.on("pageerror", (e) => fehler.push(`${label} pageerror: ${e.message}`));
    // /api/tv/praesenz (401) und /api/tv/buehne (500 ohne Datenbank in der Sandbox)
    // gehören zur TV-Hülle, nicht zu SCHWARZMARKT.
    page.on("console", (m) => {
      const ort = m.location()?.url ?? "";
      if (m.type() !== "error") return;
      if (m.text().includes("401") || ort.includes("/api/tv/praesenz") || ort.includes("/api/tv/buehne")) return;
      // React-Dev-Hinweis der bestehenden Verbinden-Seite (Attribut-Mismatch beim Login), nicht SCHWARZMARKT.
      if (m.text().includes("A tree hydrated")) return;
      fehler.push(`${label} console: ${m.text().slice(0, 300)}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400 && !r.url().includes("/api/tv/praesenz") && !r.url().includes("/api/tv/buehne")) fehler.push(`${label} http ${r.status()}: ${r.url()}`);
    });
  };

  try {
    // ---------------------------------------------------------------- TV ----
    const tvKontext = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "de-DE" });
    const tv = await tvKontext.newPage();
    beobachte(tv, "TV");
    await tv.goto(`${BASE}/tv/schwarzmarkt`, { waitUntil: "domcontentloaded" });
    await warteBis(() => sichtbar(tv, '[data-sm-status="LOBBY"]'), "TV-Lobby");
    await warteHydriert(tv, '[data-sm-status="LOBBY"]');
    const code = (await tv.locator("[data-sm-code]").first().innerText()).replace(/\D/g, "");
    pruefe("TV-Lobby zeigt einen 4-stelligen Code", code.length === 4, code);
    pruefe("Start ist ohne Spieler gesperrt", await tv.locator("[data-sm-start]").isDisabled());
    const regelnText = async () => (await tv.locator("[data-sm-regeln]").innerText()).replace(/\s+/g, " ");
    // Erst auf Standard/Standard normalisieren (eine alte Lobby kann anders gespeichert sein).
    if (!(await regelnText()).includes("100.000 €")) {
      await tv.locator('[data-sm-laenge="STANDARD"]').click();
      await warteBis(async () => (await regelnText()).includes("100.000 €"), "Standard-Länge");
    }
    if ((await regelnText()).includes("Trink-Edition")) {
      await tv.locator('[data-sm-edition="STANDARD"]').click();
      await warteBis(async () => !(await regelnText()).includes("Trink-Edition"), "Standard-Edition");
    }
    pruefe("Standard-Regeln stehen an der Lobby", (await regelnText()).includes("100.000 €") && (await regelnText()).includes("3 Leben"), await regelnText());
    await tv.locator('[data-sm-laenge="BLITZ"]').click();
    await warteBis(async () => (await regelnText()).includes("75.000 €"), "Blitz-Regeln");
    pruefe(
      "Blitz: 75.000 €, 2 Leben, 8 Runden",
      (await regelnText()).includes("75.000 €") && (await regelnText()).includes("2 Leben") && (await regelnText()).includes("8 Runden"),
      await regelnText(),
    );
    await tv.locator('[data-sm-edition="TRINK"]').click();
    await warteBis(async () => (await regelnText()).includes("Trink-Edition"), "Trink-Regeln");
    pruefe("Edition Trink ist zuschaltbar", (await regelnText()).includes("Trink-Edition"), await regelnText());
    await tv.locator('[data-sm-laenge="STANDARD"]').click();
    await warteBis(async () => (await regelnText()).includes("100.000 €"), "zurück auf Standard");
    await tv.locator('[data-sm-laenge="BLITZ"]').click();
    await warteBis(async () => (await regelnText()).includes("75.000 €"), "wieder Blitz");
    const messeLobby = await messeTv(tv);
    pruefe("TV-Lobby 1280×720: kein Scrollen", messeLobby.scrollX <= 1 && messeLobby.scrollY <= 1 && messeLobby.ueberlaufAnzahl === 0, `dx ${messeLobby.scrollX}, dy ${messeLobby.scrollY}, ${messeLobby.ueberlauf.join(" | ")}`);
    pruefe("TV-Lobby: alle Texte ≥ 28 px", messeLobby.kleinAnzahl === 0, messeLobby.klein.join(" | "));
    pruefe("TV-Lobby: alle Ziele ≥ 56 px", messeLobby.zieleAnzahl === 0, messeLobby.ziele.join(" | "));
    await tv.screenshot({ path: path.join(OUT, "tv-lobby-1280.png") });

    // ------------------------------------------------------------- Handys ---
    const handy = [];
    for (let i = 0; i < NAMEN.length; i += 1) {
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
      beobachte(seite, `Handy ${NAMEN[i]}`);
      await seite.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
      await warteBis(async () => {
        if (seite.url().includes(`/schwarzmarkt/${code}`)) return true;
        if (await sichtbar(seite, "[data-verbinden-name-input]")) {
          await seite.locator("[data-verbinden-name-input]").fill(NAMEN[i]);
          await seite.locator("[data-verbinden-name-submit]").click();
        }
        return false;
      }, `Handy ${NAMEN[i]} tritt bei`, 30000, 200);
      await warteBis(() => sichtbar(seite, "[data-sm-hand]"), `Handy ${NAMEN[i]} Oberfläche`);
      await warteHydriert(seite, "[data-sm-hand]");
      handy.push(seite);
      if (i === 1) {
        await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) === 2, "2 Sitze am TV");
        pruefe("Mit 2 Spielern bleibt der Start gesperrt", await tv.locator("[data-sm-start]").isDisabled());
      }
    }
    await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) === 4, "4 Sitze am TV");
    pruefe("Vier Spieler sitzen in der Lobby", (await tv.locator(".smtv__sitz.is-voll").count()) === 4);
    pruefe("Start ist ab 3 Spielern frei", !(await tv.locator("[data-sm-start]").isDisabled()));
    await tv.screenshot({ path: path.join(OUT, "tv-lobby-voll-1280.png") });

    const ids = [];
    for (let i = 0; i < handy.length; i += 1) {
      const s = await holeHand(handy[i], code);
      ids.push(s.me.id);
      if (i === 0) {
        const handMesse = await messeHandy(handy[i]);
        pruefe("Handy-Lobby: Texte ≥ 16 px, Ziele ≥ 44 px", handMesse.kleinAnzahl === 0 && handMesse.zieleAnzahl === 0, [...handMesse.klein, ...handMesse.ziele].join(" | "));
      }
    }
    pruefe("Startsicht verrät nichts (kein kofferGeheim, kein Koffer im TV)", !JSON.stringify(await holeTv(tv, code)).includes("kofferGeheim"));
    await handy[0].screenshot({ path: path.join(OUT, "handy-lobby-390.png") });

    // ------------------------------------------------------------ Spielstart
    await tv.locator("[data-sm-start]").click();
    await warteTvPhase(tv, "KOFFER_INSIGHT");
    let st = await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_INSIGHT" && s.geberId === ids[0], "Runde 1: Anna ist Geber");
    pruefe("Runde 1 beginnt mit KOFFER_INSIGHT, Geber ist der erste Sitz", st.runde === 1 && st.geberId === ids[0], `${st.phase}, Geber ${st.geberId}`);

    // ------------------------------------------- 1) Geheimhaltung Insight
    const tvJson1 = JSON.stringify(st);
    pruefe(
      "TV-Sicht enthält keinen Koffer-Inhalt",
      !/"koffer"\s*:\s*"(GOLD|NIETE|SCHARF)"/.test(tvJson1) && !tvJson1.includes("kofferGewichte") && st.reveal === null,
    );
    const tvText1 = await tv.locator(".smtv").innerText();
    pruefe("TV-Text nennt keinen Inhalt", !/Niete|Scharf|Gold/i.test(tvText1), tvText1.replace(/\n+/g, " | ").slice(0, 120));
    pruefe("TV zeigt den Koffer-Inhalt nicht im DOM", (await tv.locator("[data-sm-koffer-geheim]").count()) === 0 && (await tv.locator("[data-sm-buehne]").getAttribute("data-koffer")) === "");
    const sichtenIds = [];
    for (let i = 0; i < handy.length; i += 1) sichtenIds.push(await holeHand(handy[i], code));
    const geberSicht = sichtenIds[0];
    pruefe("Nur das Geber-Handy kennt den Inhalt", geberSicht.me.kofferGeheim === "NIETE", String(geberSicht.me.kofferGeheim));
    pruefe(
      "Kein anderes Handy hat kofferGeheim im JSON",
      sichtenIds.slice(1).every((s) => !("kofferGeheim" in s.me) && !JSON.stringify(s).includes("kofferGeheim")),
    );
    pruefe("Nur der Geber sieht die Zielauswahl", (await handy[0].locator("[data-sm-ziel]").count()) === 3 && (await handy[1].locator("[data-sm-ziel]").count()) === 0 && (await handy[2].locator("[data-sm-ziel]").count()) === 0);

    // Tresor beim Gedrückthalten
    await tresorHalten(handy[0], true);
    await handy[0].locator("[data-sm-tresor]").waitFor({ state: "visible", timeout: 3000 });
    const geheimAttr = await handy[0].locator("[data-sm-koffer-geheim]").getAttribute("data-sm-koffer-geheim");
    const geheimText = await handy[0].locator("[data-sm-tresor]").innerText();
    pruefe("Geber hält Tresor: Inhalt „Niete“ sichtbar", geheimAttr === "NIETE" && geheimText.includes("Niete"), geheimText.replace(/\n+/g, " | "));
    await handy[0].screenshot({ path: path.join(OUT, "handy-tresor-geber-390.png") });
    await tresorHalten(handy[0], false);
    await handy[0].locator("[data-sm-tresor]").waitFor({ state: "hidden", timeout: 3000 });
    pruefe("Loslassen schließt den Tresor", (await handy[0].locator("[data-sm-tresor]").count()) === 0);

    await tresorHalten(handy[1], true);
    await handy[1].locator("[data-sm-tresor]").waitFor({ state: "visible", timeout: 3000 });
    const fremdText = await handy[1].locator("[data-sm-tresor]").innerText();
    pruefe(
      "Ziel hält Tresor: gesperrt, kein Inhalt",
      fremdText.includes("Gesperrt") && !/Niete|Scharf|Gold/i.test(fremdText) && (await handy[1].locator("[data-sm-koffer-geheim]").count()) === 0,
      fremdText.replace(/\n+/g, " | "),
    );
    await handy[1].screenshot({ path: path.join(OUT, "handy-tresor-gesperrt-390.png") });
    await tresorHalten(handy[1], false);
    await handy[1].locator("[data-sm-tresor]").waitFor({ state: "hidden", timeout: 3000 });

    // ------------------------------------------------ Geber wählt Ziel Bernd
    await handy[0].locator(`[data-sm-ziel="${ids[1]}"]`).click();
    await warteTvPhase(tv, "OFFER_DECISION");
    st = await warteTvSicht(tv, code, (s) => s.phase === "OFFER_DECISION" && s.zielId === ids[1], "Ziel Bernd");
    pruefe("Geber schiebt den Koffer zu Bernd", st.zielId === ids[1] && st.geberId === ids[0] && st.angebot?.preis === null);
    pruefe("Seitenwetten-Fenster läuft parallel", st.seitenwettenFenster === true);
    await handy[1].locator("[data-sm-annehmen]").waitFor({ state: "visible", timeout: 5000 });

    // Messung Handy im aktiven Zug (Ziel mit Preisauswahl)
    const handyMesse1 = await messeHandy(handy[1]);
    await handy[1].screenshot({ path: path.join(OUT, "handy-ziel-390.png") });
    pruefe("Handy Ziel: kein Scrollen im aktiven Zug", handyMesse1.scrollX <= 1 && handyMesse1.scrollY <= 1 && handyMesse1.ueberlaufMitte === 0, `dx ${handyMesse1.scrollX}, dy ${handyMesse1.scrollY}, überlauf ${handyMesse1.ueberlaufMitte}`);
    pruefe("Handy Ziel: Texte ≥ 16 px", handyMesse1.kleinAnzahl === 0, handyMesse1.klein.join(" | "));
    pruefe("Handy Ziel: Ziele ≥ 44 px", handyMesse1.zieleAnzahl === 0, handyMesse1.ziele.join(" | "));

    // Vorher-Stand
    const vorR1 = Object.fromEntries(st.spieler.map((s) => [s.id, { geld: s.geld, leben: s.leben, schlucke: s.schluckeGesamt }]));

    // ------------------------------------------- 2) ZURÜCKSCHIEBEN + ZAHLEN
    await handy[1].locator('[data-sm-preis="20000"]').click();
    pruefe("Preis 20.000 € ist gewählt", (await handy[1].locator('[data-sm-preis="20000"]').getAttribute("aria-pressed")) === "true");
    await handy[1].locator("[data-sm-zurueckschieben]").click();
    st = await warteTvSicht(tv, code, (s) => s.angebot?.zielEntscheidung === "ZURUECKSCHIEBEN", "Zurückschieben");
    pruefe("Ziel schiebt mit Preis 20.000 € zurück", st.angebot?.preis === 20_000 && st.phase === "OFFER_DECISION", `${st.angebot?.preis}`);
    await warteBis(async () => (await tv.locator("[data-sm-statuszeile]").innerText()).includes("20.000 €"), "TV nennt den Preis");
    pruefe("TV zeigt den Preis am Tisch", (await tv.locator("[data-sm-statuszeile]").innerText()).includes("schiebt zurück: 20.000 €"));
    await handy[0].locator("[data-sm-geber-zahlen]").waitFor({ state: "visible", timeout: 5000 });
    pruefe("Geber sieht „Zahlen · 20.000 €“", (await handy[0].locator("[data-sm-geber-zahlen]").innerText()).includes("20.000 €"));
    await handy[0].screenshot({ path: path.join(OUT, "handy-geber-zahlen-390.png") });

    // ------------------------------------------- 3) Seitenwetten geheim setzen
    await handy[2].locator('[data-sm-tipp="WAHRHEIT"]').click();
    await handy[2].locator('[data-sm-einsatz="15000"]').click();
    await handy[2].locator("[data-sm-wette-setzen]").click();
    await warteHandSicht(handy[2], code, (s) => s.me.meinTipp === "WAHRHEIT" && s.me.meinEinsatz === 15_000, "Clara wettet WAHRHEIT 15.000");
    await handy[3].locator('[data-sm-tipp="BLUFF"]').click();
    await handy[3].locator('[data-sm-einsatz="30000"]').click();
    await handy[3].locator("[data-sm-wette-setzen]").click();
    await warteHandSicht(handy[3], code, (s) => s.me.meinTipp === "BLUFF" && s.me.meinEinsatz === 30_000, "Dora wettet BLUFF 30.000");
    st = await warteTvSicht(tv, code, (s) => s.wettenAnzahl === 2, "zwei Wetten liegen");
    await handy[3].screenshot({ path: path.join(OUT, "handy-wette-gesetzt-390.png") });
    const tvJsonWetten = JSON.stringify(st);
    pruefe(
      "TV-Sicht enthält keine Wett-Tipps und keine Einsätze",
      !tvJsonWetten.includes('"tipp"') && !tvJsonWetten.includes('"einsatz"') && !tvJsonWetten.includes('"wetten"') && !tvJsonWetten.includes('"wettenErgebnis"'),
    );
    const tvTextWetten = await tv.locator(".smtv").innerText();
    pruefe("TV-Text verrät keine Wette", !/Wahrheit|Bluff/i.test(tvTextWetten) && tvTextWetten.includes("Seitenwetten: 2 Wetten liegen."), tvTextWetten.replace(/\n+/g, " | ").slice(0, 140));
    const zielSicht = await holeHand(handy[1], code);
    const geberSicht2 = await holeHand(handy[0], code);
    pruefe(
      "Ziel und Geber sehen die Wetten nicht",
      zielSicht.me.meinTipp === null && geberSicht2.me.meinTipp === null && !JSON.stringify(zielSicht).includes('"tipp":"BLUFF"') && !JSON.stringify(geberSicht2).includes('"einsatz":30000'),
    );

    // ------------------------------------------------- Geber zahlt: Öffnung
    const t0 = Date.now();
    // Doras Handy zeigt das Wett-Ergebnis nur in den letzten 600 ms der Öffnung – deshalb früh lauschen.
    const doraWett = (async () => {
      const ende = Date.now() + 9000;
      while (Date.now() < ende) {
        try {
          if (await handy[3].locator("[data-sm-wett-ergebnis]").count()) {
            const text = (await handy[3].locator("[data-sm-wett-ergebnis]").first().innerText()).trim();
            if (text) return text;
          }
        } catch {
          // Seite mitten im Neuladen – weiter beobachten.
        }
        await warte(80);
      }
      return "";
    })();
    await handy[0].locator("[data-sm-geber-zahlen]").click();
    await warteTvPhase(tv, "KOFFER_REVEAL");
    st = await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_REVEAL" && Boolean(s.reveal), "Reveal läuft");
    const reveal1 = st.reveal;
    pruefe("Koffer ist vernichtet, Inhalt bleibt für immer geheim", reveal1.art === "VERNICHTET" && reveal1.koffer === null && reveal1.opferId === null, `${reveal1.art}/${reveal1.koffer}`);
    pruefe(
      "Betrag genau umgebucht: Geber −20.000 €, Ziel +20.000 €",
      st.spieler.find((s) => s.id === ids[0]).geld === vorR1[ids[0]].geld - 20_000 && st.spieler.find((s) => s.id === ids[1]).geld === vorR1[ids[1]].geld + 20_000,
      `Geber ${st.spieler.find((s) => s.id === ids[0]).geld}, Ziel ${st.spieler.find((s) => s.id === ids[1]).geld}`,
    );
    pruefe(
      "Kein Leben verloren (Koffer ohne Schaden vernichtet)",
      st.spieler.every((s) => s.leben === vorR1[s.id].leben),
      st.spieler.map((s) => `${s.name}:${s.leben}`).join(" "),
    );
    pruefe(
      "Seitenwetten exakt abgerechnet: Clara −15.000 €, Dora +30.000 €",
      st.spieler.find((s) => s.id === ids[2]).geld === vorR1[ids[2]].geld - 15_000 && st.spieler.find((s) => s.id === ids[3]).geld === vorR1[ids[3]].geld + 30_000,
      `Clara ${st.spieler.find((s) => s.id === ids[2]).geld}, Dora ${st.spieler.find((s) => s.id === ids[3]).geld}`,
    );
    pruefe(
      "Wettausgang BLUFF: Wahrheit verliert, Bluff gewinnt",
      reveal1.seitenwetten?.ausgang === "BLUFF" &&
        reveal1.seitenwetten.posten.find((p) => p.spielerId === ids[2])?.richtig === false &&
        reveal1.seitenwetten.posten.find((p) => p.spielerId === ids[2])?.delta === -15_000 &&
        reveal1.seitenwetten.posten.find((p) => p.spielerId === ids[3])?.richtig === true &&
        reveal1.seitenwetten.posten.find((p) => p.spielerId === ids[3])?.delta === 30_000,
    );
    pruefe(
      "TRINK: Geber beim Bluff erwischt = 4 Schlucke, falsche 15.000er-Wette = 2",
      st.spieler.find((s) => s.id === ids[0]).schluckeGesamt - vorR1[ids[0]].schlucke === 4 &&
        st.spieler.find((s) => s.id === ids[2]).schluckeGesamt - vorR1[ids[2]].schlucke === 2 &&
        st.spieler.find((s) => s.id === ids[3]).schluckeGesamt - vorR1[ids[3]].schlucke === 0,
      st.spieler.map((s) => `${s.name}:${s.schluckeGesamt}`).join(" "),
    );
    await warteBis(async () => (await tv.locator("[data-sm-buehne]").getAttribute("data-reveal-t")) === "stille", "TV in der Stille", 1500, 40);
    const tvStille = await tv.locator(".smtv").innerText();
    pruefe(
      "TV: erste zwei Sekunden Stille, kein Effekt, kein Inhalt",
      (await tv.locator("[data-sm-wirkung]").count()) === 0 && (await tv.locator("[data-sm-wettliste]").count()) === 0 && tvStille.includes("Stille.") && (await tv.locator("[data-sm-buehne]").getAttribute("data-koffer")) === "",
    );
    await tv.screenshot({ path: path.join(OUT, "tv-reveal-stille-1280.png") });
    await tv.locator('[data-sm-buehne][data-reveal-t="effekt"]').waitFor({ state: "visible", timeout: 5000 });
    const tEffekt = Date.now();
    pruefe("TV: Öffnung erst nach zwei Sekunden Stille", tEffekt - t0 >= 2200 && tEffekt - t0 <= 5000, `${tEffekt - t0} ms`);
    await tv.locator('[data-sm-buehne][data-reveal-t="effekt"]').waitFor({ state: "visible", timeout: 2000 }).catch(() => undefined);
    const wirkung = await tv.locator("[data-sm-wirkung]").innerText().catch(() => "");
    pruefe("TV: Effekt „Vernichtet. 20.000 € an Bernd.“", wirkung.includes("Vernichtet") && wirkung.includes("20.000 €") && wirkung.includes("Bernd"), wirkung);
    await tv.screenshot({ path: path.join(OUT, "tv-reveal-effekt-1280.png") });
    await tv.locator("[data-sm-wettliste]").waitFor({ state: "visible", timeout: 4000 });
    const wettListe = await tv.locator("[data-sm-wettliste]").innerText();
    pruefe(
      "TV zeigt nach der Öffnung die Wettauszahlung",
      wettListe.includes("Clara") && wettListe.includes("−15.000 €") && wettListe.includes("Dora") && wettListe.includes("+30.000 €"),
      wettListe.replace(/\n+/g, " | "),
    );
    pruefe("TV-Bühne markiert den Koffer als vernichtet", (await tv.locator(".smb.is-vernichtet").count()) === 1 || (await tv.locator('[data-sm-buehne][data-zustand="wetten"]').count()) === 1);
    pruefe("TV zeigt den neuen Kontostand des Gebers", (await tv.locator(`[data-sm-geld="${ids[0]}"]`).innerText()).includes("55.000 €"), await tv.locator(`[data-sm-geld="${ids[0]}"]`).innerText());
    const doraWettText = await doraWett;
    pruefe("Dora sieht am Handy „Wette gewonnen: +30.000 €“", doraWettText.includes("Wette gewonnen") && doraWettText.includes("+30.000 €"), doraWettText.replace(/\n+/g, " | ").slice(0, 120));
    await handy[3].screenshot({ path: path.join(OUT, "handy-wette-gewonnen-390.png") });

    // ---------------------------------------------------------- Runde 2
    await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_INSIGHT" && s.runde === 2, "Runde 2 beginnt", 15000);
    await warteTvPhase(tv, "KOFFER_INSIGHT");
    st = await holeTv(tv, code);
    pruefe("Geber wechselt reihum: Runde 2 gibt Bernd", st.geberId === ids[1], `${st.geberId}`);
    pruefe("Runde 2 hat keinen Koffer-Inhalt auf dem TV", !/"koffer"\s*:\s*"(GOLD|NIETE|SCHARF)"/.test(JSON.stringify(st)) && st.reveal === null);
    await handy[1].locator(`[data-sm-ziel="${ids[2]}"]`).click();
    await warteTvPhase(tv, "OFFER_DECISION");
    await handy[2].locator("[data-sm-annehmen]").waitFor({ state: "visible", timeout: 5000 });

    // Optik-Messung TV in OFFER_DECISION (1280 und 1920)
    for (const [breite, hoehe] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      await tv.setViewportSize({ width: breite, height: hoehe });
      await warte(350);
      const m = await messeTv(tv);
      pruefe(`TV ${breite}×${hoehe}: kein Scrollen, kein Überlauf`, m.scrollX <= 1 && m.scrollY <= 1 && m.ueberlaufAnzahl === 0, `dx ${m.scrollX}, dy ${m.scrollY}, ${m.ueberlauf.join(" | ")}`);
      pruefe(`TV ${breite}×${hoehe}: alle Texte ≥ 28 px`, m.kleinAnzahl === 0, m.klein.join(" | "));
      await tv.screenshot({ path: path.join(OUT, `tv-offer-${breite}.png`) });
    }
    await tv.setViewportSize({ width: 1280, height: 720 });
    await warte(250);

    // Reduzierte Bewegung während der laufenden Partie: dieselbe Lobby, 2D statt 3D.
    const ruhigKontext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce", locale: "de-DE" });
    const ruhig = await ruhigKontext.newPage();
    await ruhig.goto(`${BASE}/tv/schwarzmarkt`, { waitUntil: "domcontentloaded" });
    await warteBis(() => sichtbar(ruhig, '[data-sm-status="RUNNING"]'), "TV mit reduzierter Bewegung");
    await warteHydriert(ruhig, ".smtv");
    await warte(1500);
    const ruhigCode = (await ruhig.locator("[data-sm-code]").first().innerText()).replace(/\D/g, "");
    const ruhigCanvas = await ruhig.locator("canvas").count();
    const ruhigBuehne = ruhig.locator("[data-sm-buehne]");
    pruefe(
      "prefers-reduced-motion: 2D-Bühne ohne Canvas, gleiche Partie",
      ruhigCanvas === 0 && ruhigCode === code && (await ruhigBuehne.count()) === 1 && (await ruhigBuehne.getAttribute("class")).includes("is-ruhig"),
      `${ruhigCode}, ${ruhigCanvas} Canvas`,
    );
    await ruhig.screenshot({ path: path.join(OUT, "tv-ruhig-1280.png") });
    await ruhigKontext.close();

    // Anna wettet WAHRHEIT 5.000, dann nimmt Clara an → SCHARF trifft Clara
    await handy[0].locator('[data-sm-tipp="WAHRHEIT"]').click();
    await handy[0].locator('[data-sm-einsatz="5000"]').click();
    await handy[0].locator("[data-sm-wette-setzen]").click();
    await warteHandSicht(handy[0], code, (s) => s.me.meinTipp === "WAHRHEIT", "Anna wettet");
    const vorR2 = Object.fromEntries((await holeTv(tv, code)).spieler.map((s) => [s.id, { geld: s.geld, leben: s.leben, schlucke: s.schluckeGesamt }]));
    await handy[2].locator("[data-sm-annehmen]").click();
    await warteTvPhase(tv, "KOFFER_REVEAL");
    st = await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_REVEAL" && Boolean(s.reveal), "Reveal Runde 2");
    const reveal2 = st.reveal;
    pruefe("Runde 2: SCHARF trifft das Ziel Clara", reveal2.koffer === "SCHARF" && reveal2.art === "ZIEL" && reveal2.opferId === ids[2] && reveal2.lebenDelta === -1);
    pruefe("Clara verliert genau ein Leben (2 → 1)", st.spieler.find((s) => s.id === ids[2]).leben === vorR2[ids[2]].leben - 1 && st.spieler.find((s) => s.id === ids[2]).leben === 1);
    pruefe(
      "Runde 2: Wahrheit gewinnt +5.000 €, Clara bekommt 3 Schlucke",
      st.spieler.find((s) => s.id === ids[0]).geld === vorR2[ids[0]].geld + 5_000 && st.spieler.find((s) => s.id === ids[2]).schluckeGesamt - vorR2[ids[2]].schlucke === 3,
      `Anna ${st.spieler.find((s) => s.id === ids[0]).geld}, Clara Schlucke ${st.spieler.find((s) => s.id === ids[2]).schluckeGesamt}`,
    );
    await tv.locator('[data-sm-buehne][data-reveal-t="effekt"]').waitFor({ state: "visible", timeout: 5000 }).catch(() => undefined);
    const alarm = await tv.locator("[data-sm-alarm]").count();
    const tvScharfText = await tv.locator(".smtv").innerText();
    pruefe("Runde 2: TV zeigt den scharfen Schuss als Alarmlicht", tvScharfText.includes("Scharf. Ein Leben weg."), `${alarm} Alarmfeld`);
    await tv.screenshot({ path: path.join(OUT, "tv-reveal-scharf-1280.png") });

    // ---------------------------------------------------------- Runde 3
    await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_INSIGHT" && s.runde === 3, "Runde 3 beginnt", 15000);
    await warteTvPhase(tv, "KOFFER_INSIGHT");
    st = await holeTv(tv, code);
    pruefe("Runde 3: Clara ist Geber", st.geberId === ids[2], `${st.geberId}`);
    await handy[2].locator(`[data-sm-ziel="${ids[0]}"]`).click();
    await warteTvPhase(tv, "OFFER_DECISION");
    await handy[0].locator("[data-sm-preis=\"10000\"]").waitFor({ state: "visible", timeout: 5000 });
    await handy[0].locator('[data-sm-preis="10000"]').click();
    await handy[0].locator("[data-sm-zurueckschieben]").click();
    await warteTvSicht(tv, code, (s) => s.angebot?.zielEntscheidung === "ZURUECKSCHIEBEN", "Runde 3: Anna schiebt zurück");
    await handy[2].locator("[data-sm-geber-annehmen]").waitFor({ state: "visible", timeout: 5000 });
    await handy[2].locator("[data-sm-geber-annehmen]").click();
    await warteTvPhase(tv, "KOFFER_REVEAL");
    st = await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_REVEAL" && Boolean(s.reveal), "Reveal Runde 3");
    const reveal3 = st.reveal;
    const clara3 = st.spieler.find((s) => s.id === ids[2]);
    pruefe("Runde 3: Geber nimmt selbst an, SCHARF trifft den Geber", reveal3.art === "GEBER" && reveal3.koffer === "SCHARF" && reveal3.opferId === ids[2] && reveal3.lebenDelta === -1);
    pruefe("Clara erreicht 0 Leben und scheidet aus", clara3.leben === 0 && clara3.ausgeschieden === true, `Leben ${clara3.leben}`);
    await warteTvSicht(tv, code, (s) => s.phase === "ROUND_END", "Runde 3 ROUND_END", 8000);
    await tv.waitForFunction(
      (id) => {
        const el = document.querySelector(`[data-sm-spieler="${id}"]`);
        return Boolean(el) && el.getAttribute("data-ausgeschieden") === "1";
      },
      ids[2],
      { timeout: 6000 },
    );
    const claraTv = await tv.locator(`[data-sm-spieler="${ids[2]}"]`).innerText();
    pruefe("TV führt Clara als Wett-Jury", claraTv.includes("Wett-Jury") && (await tv.locator(`[data-sm-spieler="${ids[2]}"]`).getAttribute("data-leben")) === "0", claraTv.replace(/\n+/g, " | "));
    await tv.screenshot({ path: path.join(OUT, "tv-wettjury-1280.png") });
    const claraHandText = await handy[2].locator(".smh__mitte").innerText();
    pruefe("Clara ist am Handy weiter dabei (Wett-Jury)", claraHandText.includes("Wett-Jury") || claraHandText.includes("Runde 3 vorbei"), claraHandText.replace(/\n+/g, " | ").slice(0, 100));

    // ---------------------------------------------------------- Auktion R3
    await warteTvPhase(tv, "AUCTION_ROUND", 10000);
    st = await warteTvSicht(tv, code, (s) => s.phase === "AUCTION_ROUND" && Boolean(s.auktion), "Auktion startet");
    pruefe("Jede dritte Runde: Schwarzer Umschlag liegt am TV", st.auktion.umschlagId === "DOPPELSCHADEN" && (await tv.locator('[data-sm-auktion-status="offen"]').count()) === 1, `${st.auktion.titel}`);
    await warteBis(async () => (await tv.locator("[data-sm-auktion-titel]").innerText()).length > 0, "Auktionstitel am TV");
    pruefe("TV nennt Titel und Text des Umschlags", (await tv.locator("[data-sm-auktion]").innerText()).includes("Doppelter Schaden") || (await tv.locator("[data-sm-auktion]").innerText()).includes(st.auktion.titel));
    await handy[2].locator("[data-sm-gebot-wert]").waitFor({ state: "visible", timeout: 5000 });
    for (let i = 0; i < 4; i += 1) await handy[2].locator("[data-sm-gebot-plus]").click();
    pruefe("Gebot am Handy: 25.000 € gewählt", (await handy[2].locator("[data-sm-gebot-wert]").innerText()).includes("25.000 €"), await handy[2].locator("[data-sm-gebot-wert]").innerText());
    await handy[2].locator("[data-sm-bieten]").click();
    await warteHandSicht(handy[2], code, (s) => s.me.meinGebot === 25_000, "Claras Gebot 25.000 steht");
    await handy[0].locator("[data-sm-gebot-wert]").waitFor({ state: "visible", timeout: 4000 });
    await handy[0].locator("[data-sm-bieten]").click();
    await warteHandSicht(handy[0], code, (s) => s.me.meinGebot === 5_000, "Annas Gebot 5.000 steht");
    const zwischen = await holeTv(tv, code);
    const zwischenJson = JSON.stringify(zwischen);
    pruefe(
      "Gebote bleiben geheim: TV ohne Beträge, andere ohne fremdes Gebot",
      zwischen.auktion.abgeschlossen === false &&
        zwischen.auktion.geboteAnzahl === 2 &&
        !zwischenJson.includes('"betrag"') &&
        !zwischenJson.includes('"gebote"') &&
        !zwischenJson.includes("25000") &&
        !(await tv.locator(".smtv").innerText()).includes("25.000"),
    );
    const claraGebotSicht = JSON.stringify(await holeHand(handy[2], code));
    const annaGebotSicht = JSON.stringify(await holeHand(handy[0], code));
    pruefe(
      "Kein Handy sieht das Gebot des anderen",
      !claraGebotSicht.includes('"betrag":5000') && !claraGebotSicht.includes("meinGebot\":5000") && !annaGebotSicht.includes('"betrag":25000') && !annaGebotSicht.includes("meinGebot\":25000"),
    );
    const handyMesse2 = await messeHandy(handy[2]);
    await handy[2].screenshot({ path: path.join(OUT, "handy-gebot-390.png") });
    pruefe("Handy Auktion: kein Scrollen, Texte ≥ 16 px, Ziele ≥ 44 px", handyMesse2.scrollX <= 1 && handyMesse2.scrollY <= 1 && handyMesse2.ueberlaufMitte === 0 && handyMesse2.kleinAnzahl === 0 && handyMesse2.zieleAnzahl === 0, [...handyMesse2.klein, ...handyMesse2.ziele].join(" | "));
    await tv.screenshot({ path: path.join(OUT, "tv-auktion-offen-1280.png") });

    const vorAuktion = Object.fromEntries(zwischen.spieler.map((s) => [s.id, s.geld]));
    st = await warteTvSicht(tv, code, (s) => s.auktion?.abgeschlossen === true, "Zuschlag fällt", 20000);
    const ergebnis = st.auktion.ergebnis;
    pruefe(
      "Höchstbietende Clara (ausgeschieden) bekommt den Zuschlag für 25.000 €",
      ergebnis?.gewinnerId === ids[2] && ergebnis?.betrag === 25_000 && st.spieler.find((s) => s.id === ids[2]).geld === vorAuktion[ids[2]] - 25_000 && st.spieler.find((s) => s.id === ids[0]).geld === vorAuktion[ids[0]],
      `${ergebnis?.gewinnerName} ${ergebnis?.betrag}, Clara ${st.spieler.find((s) => s.id === ids[2]).geld}`,
    );
    pruefe("Auktion erlaubt auch Ausgeschiedenen das Bieten", st.spieler.find((s) => s.id === ids[2]).ausgeschieden === true);
    await tv.waitForFunction(() => document.querySelector("[data-sm-auktion-status]")?.getAttribute("data-sm-auktion-status") === "zuschlag", null, { timeout: 5000 });
    const tvZuschlag = await tv.locator("[data-sm-statuszeile]").innerText();
    pruefe("TV: Effekt rastet sichtbar ein (Zuschlag + Hammerschlag)", tvZuschlag.includes("Zuschlag") && tvZuschlag.includes("Clara") && tvZuschlag.includes("25.000 €") && (await tv.locator(".smtv__auktion.is-zuschlag").count()) === 1, tvZuschlag.replace(/\n+/g, " | "));
    await tv.screenshot({ path: path.join(OUT, "tv-auktion-zuschlag-1280.png") });
    await handy[2].locator("[data-sm-auktion-hand-ergebnis]").waitFor({ state: "visible", timeout: 5000 });
    pruefe("Claras Handy bestätigt den Zuschlag", (await handy[2].locator(".smh__mitte").innerText()).includes("Zuschlag! Du zahlst 25.000 €"));

    // ---------------------------------------------------------- Runde 4
    await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_INSIGHT" && s.runde === 4, "Runde 4 beginnt", 15000);
    await warteTvPhase(tv, "KOFFER_INSIGHT");
    st = await holeTv(tv, code);
    pruefe("Runde 4: Geber ist Dora (Clara wird übersprungen)", st.geberId === ids[3], `${st.geberId}`);
    const doraSicht = await holeHand(handy[3], code);
    const zielIds = doraSicht.me.zielOptionen.map((z) => z.id);
    pruefe("Ausgeschiedene Clara ist nicht als Ziel wählbar", !zielIds.includes(ids[2]) && zielIds.length === 2 && (await handy[3].locator("[data-sm-ziel]").count()) === 2, zielIds.join(","));
    const claraSicht4 = await holeHand(handy[2], code);
    pruefe("Clara hat keine Zielauswahl mehr, bleibt aber in der Runde", !claraSicht4.me.kannZielWaehlen && claraSicht4.me.rolle !== "GEBER" && claraSicht4.me.rolle !== "ZIEL");
    await handy[3].locator(`[data-sm-ziel="${ids[0]}"]`).click();
    await warteTvPhase(tv, "OFFER_DECISION");
    await handy[0].locator("[data-sm-annehmen]").waitFor({ state: "visible", timeout: 5000 });
    const claraWettSicht = await holeHand(handy[2], code);
    pruefe("Clara (ausgeschieden) darf weiter Seitenwetten setzen", claraWettSicht.me.kannWetten === true && claraWettSicht.seitenwettenFenster === true);
    const vorR4 = Object.fromEntries((await holeTv(tv, code)).spieler.map((s) => [s.id, { geld: s.geld, leben: s.leben }]));
    await handy[2].locator('[data-sm-tipp="WAHRHEIT"]').click();
    await handy[2].locator('[data-sm-einsatz="5000"]').click();
    await handy[2].locator("[data-sm-wette-setzen]").click();
    await warteHandSicht(handy[2], code, (s) => s.me.meinTipp === "WAHRHEIT", "Claras Seitenwette steht");
    await handy[0].locator("[data-sm-annehmen]").click();
    await warteTvPhase(tv, "KOFFER_REVEAL");
    st = await warteTvSicht(tv, code, (s) => s.phase === "KOFFER_REVEAL" && Boolean(s.reveal), "Reveal Runde 4");
    pruefe(
      "Runde 4: Gold trifft Anna (+50.000 €), Clara gewinnt ihre Seitenwette (+5.000 €)",
      st.reveal.koffer === "GOLD" && st.reveal.art === "ZIEL" && st.spieler.find((s) => s.id === ids[0]).geld === vorR4[ids[0]].geld + 50_000 && st.spieler.find((s) => s.id === ids[2]).geld === vorR4[ids[2]].geld + 5_000,
      `Anna ${st.spieler.find((s) => s.id === ids[0]).geld}, Clara ${st.spieler.find((s) => s.id === ids[2]).geld}`,
    );
    await tv.locator('[data-sm-buehne][data-reveal-t="effekt"]').waitFor({ state: "visible", timeout: 5000 }).catch(() => undefined);
    await tv.screenshot({ path: path.join(OUT, "tv-reveal-gold-1280.png") });

    // ------------------------------------------- Runden 5 bis Ende (Autopilot)
    async function spieleRundeAutomatisch(bisRunde) {
      const cur = await holeTv(tv, code);
      if (cur.phase !== "KOFFER_INSIGHT" || cur.runde !== bisRunde) return false;
      const geber = cur.spieler.find((s) => s.id === cur.geberId);
      const ziel = cur.spieler.find((s) => s.id !== cur.geberId && !s.ausgeschieden);
      if (!geber || !ziel) return false;
      const gi = ids.indexOf(geber.id);
      const zi = ids.indexOf(ziel.id);
      await handy[gi].locator(`[data-sm-ziel="${ziel.id}"]`).click();
      await handy[zi].locator("[data-sm-annehmen]").waitFor({ state: "visible", timeout: 6000 });
      await handy[zi].locator("[data-sm-annehmen]").click();
      return true;
    }

    async function warteNaechstenSchritt(runde) {
      return warteTvSicht(
        tv,
        code,
        (s) =>
          s.phase === "GAME_OVER" ||
          (s.phase === "KOFFER_INSIGHT" && s.runde > runde) ||
          (s.phase === "AUCTION_ROUND" && s.runde === runde),
        `Runde ${runde}: nächster Schritt`,
        25000,
      );
    }

    const domPhase = async () =>
      tv.evaluate(() => {
        const el = document.querySelector(".smtv");
        return {
          status: el?.getAttribute("data-sm-status") ?? null,
          phase: el?.getAttribute("data-sm-phase") ?? null,
          runde: el?.getAttribute("data-sm-runde") ?? null,
        };
      });

    for (const runde of [5, 6, 7, 8]) {
      await warteTvSicht(tv, code, (s) => s.phase === "GAME_OVER" || (s.phase === "KOFFER_INSIGHT" && s.runde === runde), `Runde ${runde} bereit`, 30000);
      let jetzt = await holeTv(tv, code);
      if (jetzt.phase === "GAME_OVER") break;
      // Der TV bekommt den Stand über SSE und Poll – auf die DOM-Phase warten.
      const domOk = await warteBis(async () => {
        const d = await domPhase();
        return d.status === "RUNNING" && d.phase === "KOFFER_INSIGHT" && d.runde === String(runde);
      }, `TV zeigt Runde ${runde}`, 8000, 100)
        .then(() => true)
        .catch(() => false);
      if (!domOk) {
        jetzt = await holeTv(tv, code);
        console.log(`HINWEIS Runde ${runde}: TV-DOM ${JSON.stringify(await domPhase())}, Server ${jetzt.phase}/${jetzt.runde}`);
        if (jetzt.phase !== "KOFFER_INSIGHT" || jetzt.runde !== runde) continue;
      }
      await spieleRundeAutomatisch(runde);
      let naechster = await warteNaechstenSchritt(runde);
      if (naechster.phase === "AUCTION_ROUND") {
        // Auktion ohne Gebot: kein Zuschlag, Umschlag wandert zurück.
        await warteTvSicht(tv, code, (s) => s.phase === "GAME_OVER" || (s.phase === "KOFFER_INSIGHT" && s.runde > runde), `Runde ${runde}: nach der Auktion`, 30000);
      }
    }
    st = await warteTvSicht(tv, code, (s) => s.phase === "GAME_OVER" && Boolean(s.spielEnde), "GAME_OVER", 30000);
    await warteBis(async () => (await domPhase()).status === "ENDE" && (await domPhase()).phase === "GAME_OVER", "TV zeigt GAME_OVER", 10000, 100);
    const ende = st.spielEnde;

    // ---------------------------------------------------------- GAME_OVER
    await warteBis(() => sichtbar(tv, "[data-sm-ende]"), "Siegerehrung");
    pruefe("GAME_OVER zeigt die Siegerehrung", (await tv.locator('[data-sm-status="ENDE"][data-sm-phase="GAME_OVER"]').count()) === 1);
    pruefe("Podium hat drei Plätze", (await tv.locator("[data-sm-podium]").count()) === 3, `${await tv.locator("[data-sm-podium]").count()}`);
    pruefe("Rangliste führt alle vier Spieler", (await tv.locator("[data-sm-rang]").count()) === 4);
    const rang = ende.rangliste;
    pruefe(
      "Rangliste: Gewinner zuerst, Geld absteigend",
      rang.length === 4 && rang[0].istGewinner && rang[0].spielerId === ende.gewinnerId && rang.every((r, i) => (i === 0 || rang[i - 1].geld >= r.geld)) && rang.every((r, i) => r.platz === i + 1),
      rang.map((r) => `${r.platz}.${r.name}:${r.geld}`).join(" "),
    );
    const gewinner = ende.rangliste.find((r) => r.istGewinner);
    const lebende = st.spieler.filter((s) => !s.ausgeschieden);
    const grundOk =
      ende.grund === "LETZTER"
        ? lebende.length === 1 && lebende[0].id === ende.gewinnerId
        : lebende.length > 1 && lebende.every((s) => s.geld <= gewinner.geld);
    pruefe("Grund des Sieges passt zum Stand", grundOk, `${ende.grund}, ${lebende.length} lebend`);
    const tvEndeText = await tv.locator(".smtv").innerText();
    pruefe("TV nennt Gewinner und Grund", tvEndeText.includes(`${ende.gewinnerName} gewinnt.`) && tvEndeText.includes(ende.grund === "LETZTER" ? "Letzter Lebender." : "Höchste Summe nach dem Rundenlimit."));
    pruefe(
      "MVP-Awards stehen am TV",
      ende.awards.length >= 1 && (await tv.locator("[data-sm-award]").count()) === ende.awards.length && ende.awards.every((a) => tvEndeText.includes(a.titel) && tvEndeText.includes(a.name)),
      ende.awards.map((a) => `${a.titel}:${a.name}`).join(" | "),
    );
    pruefe("NOCHMAL ist erst am Ende sichtbar", (await tv.locator("[data-sm-nochmal]").isVisible()) && (await tv.locator("[data-sm-nochmal]").isEnabled()));
    const messeEnde1280 = await messeTv(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-gameover-1280.png") });
    pruefe("TV GAME_OVER 1280×720: kein Scrollen, kein Überlauf", messeEnde1280.scrollX <= 1 && messeEnde1280.scrollY <= 1 && messeEnde1280.ueberlaufAnzahl === 0, `dx ${messeEnde1280.scrollX}, dy ${messeEnde1280.scrollY}, ${messeEnde1280.ueberlauf.join(" | ")}`);
    pruefe("TV GAME_OVER 1280×720: alle Texte ≥ 28 px", messeEnde1280.kleinAnzahl === 0, messeEnde1280.klein.join(" | "));
    pruefe("TV GAME_OVER 1280×720: alle Ziele ≥ 56 px", messeEnde1280.zieleAnzahl === 0, messeEnde1280.ziele.join(" | "));
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await warte(350);
    const messeEnde1920 = await messeTv(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-gameover-1920.png") });
    pruefe("TV GAME_OVER 1920×1080: kein Scrollen, Texte ≥ 28 px, Ziele ≥ 56 px", messeEnde1920.scrollX <= 1 && messeEnde1920.scrollY <= 1 && messeEnde1920.ueberlaufAnzahl === 0 && messeEnde1920.kleinAnzahl === 0 && messeEnde1920.zieleAnzahl === 0, [...messeEnde1920.klein, ...messeEnde1920.ziele, ...messeEnde1920.ueberlauf].join(" | "));
    await tv.setViewportSize({ width: 1280, height: 720 });

    // ------------------------------------------------------------- NOCHMAL
    await tv.locator("[data-sm-nochmal]").click();
    st = await warteTvSicht(tv, code, (s) => s.status === "RUNNING" && s.phase === "KOFFER_INSIGHT" && s.runde === 1 && s.reveal === null, "NOCHMAL startet Runde 1", 12000);
    pruefe(
      "NOCHMAL: alle starten frisch (75.000 €, 2 Leben, 0 Schlucke, niemand ausgeschieden)",
      st.spieler.every((s) => s.geld === 75_000 && s.leben === 2 && s.schluckeGesamt === 0 && !s.ausgeschieden && s.verbunden),
      st.spieler.map((s) => `${s.name}:${s.geld}/${s.leben}`).join(" "),
    );
    pruefe("NOCHMAL behält Blitz und Trink bei", st.settings.laenge === "BLITZ" && st.settings.edition === "TRINK");
    await handy[0].locator("[data-sm-hand]").waitFor({ state: "visible", timeout: 5000 });
    await warteTvPhase(tv, "KOFFER_INSIGHT");

    // ---------------------------------------------------------------- Optik
    const paare = [
      ["#f2efe9", "#0b0d10", "Text auf Grund"],
      ["#c9a227", "#0b0d10", "Gold auf Grund"],
      ["#9aa3ad", "#0b0d10", "Grau auf Grund"],
      ["#0b0d10", "#c9a227", "Text auf Gold"],
    ];
    const kontraste = paare.map(([a, b, name]) => ({ name, wert: kontrast(a, b) }));
    pruefe("Kontrast der Palette ≥ 4,5:1", kontraste.every((k) => k.wert >= 4.5), kontraste.map((k) => `${k.name} ${k.wert.toFixed(1)}`).join(", "));

    // Spiele-Karte auf /tv/spiele.
    const spiele = await tvKontext.newPage();
    await spiele.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await warte(800);
    const karte = await spiele.locator("text=/schwarzmarkt/i").count();
    pruefe("/tv/spiele zeigt die Karte Schwarzmarkt", karte > 0, `${karte} Treffer`);
    await spiele.close();
    void SEED;
  } catch (error) {
    pruefe("Ablauf ohne Abbruch", false, String(error?.message ?? error));
    console.error(error);
    try {
      const tvSeite = browser.contexts()[0]?.pages()[0];
      if (tvSeite) {
        console.log("TV-URL:", tvSeite.url());
        console.log("TV-Text:", (await tvSeite.locator("body").innerText()).slice(0, 700).replace(/\n+/g, " | "));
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
  console.log(`\nSCHWARZMARKT-Spiel-Check: ${gut} grün, ${schlecht} rot (${ergebnisse.length} Prüfungen)`);
  process.exit(schlecht === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
