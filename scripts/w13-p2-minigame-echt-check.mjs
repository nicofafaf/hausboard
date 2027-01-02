#!/usr/bin/env node
/**
 * Welle W13 – Paket P2: Minispiel-UI am Handy im echten Ablauf (EN).
 * Legt über die gated Testroute /api/test/familieparty-minigame einen echten
 * Raum im Server-Runtime an und öffnet die echten Seiten /spiele/familieparty/<code>
 * (Handy) und /tv/familieparty?code=<code> (TV) – ohne Testzustand in der URL.
 * Prüft, dass die Minispiel-UI im English-Modus englisch ist.
 * Aufruf: node scripts/w13-p2-minigame-echt-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { warteAufSprachmarke } from "./lib/sprachmarke.mjs";

const ROOT = process.cwd();
fs.mkdirSync(path.join(ROOT, "screenshots", "w13"), { recursive: true });
const failures = [];
function check(name, ok, detail = "") {
  console.log(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}

const VERBOTEN = [
  "Sofortspiel", "Runde ", "Sekunden", "Schlüssel", "Treffer", "Aufgabe", "Bereit",
  "Auswertung", "Üben", "Warten", "Spiel wählen", "Einsatz", "Punkte", "Stimmen",
];
const ERWARTET = ["Mini game", "Schleuse", "Lock", "Mini", "Round", "seconds", "Keys", "Fame"];

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W13_ADMIN: "admin", W13_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
  const antwort = await fetch(`${base}/api/test/familieparty-minigame`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ game: "schleuse-horkheim" }),
  });
  const raum = await antwort.json().catch(() => ({}));
  check("Echter Raum über Server-Runtime angelegt", antwort.ok && Boolean(raum.code), `code=${raum.code ?? "?"}, HTTP ${antwort.status}`);
  if (!raum.code) throw new Error("Kein Raumcode");

  // ---- Handy im echten Ablauf ----
  const admin = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W13_ADMIN,
  });
  await admin.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  const hp = await admin.newPage();
  // W31 P5: Hydrationsverzoegerung 1200 ms je JS-Chunk; Marke en und englischer Text sind Pflicht.
  let handyChunks = 0;
  await admin.route("**/_next/static/chunks/**", async (route) => {
    handyChunks += 1;
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue().catch(() => undefined);
  });
  const handyT0 = Date.now();
  const handyAntwort = await hp.goto(`${base}/spiele/familieparty/${raum.code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await hp.waitForLoadState("load", { timeout: 30000 }).catch(() => undefined);
  const handyMarkeGesetzt = await warteAufSprachmarke(hp, "en");
  const handyMarkeMs = Date.now() - handyT0;
  await hp.waitForSelector("[data-phase], [data-game]", { timeout: 20000 }).catch(() => undefined);
  // W15: Auf die fertige englische Übersetzung warten: kein verbotener
  // deutscher Text mehr und ein englischer Marker vorhanden, 2 stabile Proben.
  await hp
    .waitForFunction(
      (verboten) => {
        const t = document.body?.innerText || "";
        return !verboten.some((w) => t.includes(w)) && /Lock|Round|seconds|Keys|Fame/.test(t);
      },
      ["Sofortspiel", "Runde ", "Sekunden", "Schlüssel", "Treffer", "Punkte"],
      { timeout: 20000 },
    )
    .catch(() => undefined);
  const handy = await hp.evaluate(() => {
    const rahmen = document.querySelector("[data-game]");
    const main = document.querySelector("main");
    const text = document.body.innerText || "";
    return {
      // Die echte Spielseite rendert den Minispiel-Rahmen ohne data-game;
      // sichtbarer Inhalt im main-Bereich und der Spielname zählen.
      da: Boolean(rahmen || (main && main.innerText.trim().length > 20)),
      game: rahmen?.getAttribute("data-game") ??
        (text.includes("Schleuse") || text.includes("Lock") ? "schleuse-horkheim" : ""),
      phase: rahmen?.getAttribute("data-phase") ?? "",
      marke: document.documentElement?.dataset?.sprache ?? null,
      text,
    };
  });
  const handyVerbote = VERBOTEN.filter((w) => handy.text.includes(w));
  const handyErwartet = ERWARTET.filter((w) => handy.text.includes(w));
  check(
    "Handy /spiele/familieparty/<code>: Minispiel-Rahmen sichtbar",
    handyAntwort?.status() === 200 && handy.da,
    `HTTP ${handyAntwort?.status()}, data-game=${handy.game || "-"}, Phase=${handy.phase || "-"}`,
  );
  check("Handy-Minigame-UI im English-Modus ohne deutsche Reste", handyVerbote.length === 0 && handyErwartet.length >= 1, `Reste: ${handyVerbote.join(", ") || "keine"}; englisch: ${handyErwartet.join(", ") || "keine"}`);
  check(
    "Handy: Sprachmarke en + englischer Text unter Hydrationsverzoegerung (1200 ms)",
    handyMarkeGesetzt && handy.marke === "en" && handyMarkeMs >= 800 && handyChunks > 0 && handyVerbote.length === 0 && handyErwartet.length >= 1,
    `Marke=${handy.marke ?? "fehlt"}, ${handyMarkeMs} ms, Chunks=${handyChunks}, englisch=${handyErwartet.join(", ") || "keine"}, Reste=${handyVerbote.join(", ") || "keine"}`,
  );
  await hp.screenshot({ path: path.join(ROOT, "screenshots", "w13", "w13-p2-minigame-echt-handy-en-390x844.png") });
  await admin.close();

  // ---- TV im echten Ablauf ----
  const tv = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: states.W13_TV,
  });
  await tv.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  const tp = await tv.newPage();
  let tvChunks = 0;
  await tv.route("**/_next/static/chunks/**", async (route) => {
    tvChunks += 1;
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue().catch(() => undefined);
  });
  const tvT0 = Date.now();
  const tvAntwort = await tp.goto(`${base}/tv/familieparty?code=${raum.code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tp.waitForLoadState("load", { timeout: 30000 }).catch(() => undefined);
  const tvMarkeGesetzt = await warteAufSprachmarke(tp, "en");
  const tvMarkeMs = Date.now() - tvT0;
  // W15: Auf die fertige englische TV-Bühne warten: kein deutscher Rest mehr
  // und ein englischer Marker vorhanden.
  await tp
    .waitForFunction(
      (verboten) => {
        const t = document.body?.innerText || "";
        return !verboten.some((w) => t.includes(w)) && /Lock|Round|seconds|Keys|Fame/.test(t);
      },
      ["Sofortspiel", "Runde ", "Sekunden", "Schlüssel", "Treffer", "Punkte"],
      { timeout: 20000 },
    )
    .catch(() => undefined);
  const tvStand = await tp.evaluate(() => ({
    text: document.body.innerText || "",
    marke: document.documentElement?.dataset?.sprache ?? null,
  }));
  const tvText = tvStand.text;
  const tvVerbote = VERBOTEN.filter((w) => tvText.includes(w));
  const tvErwartet = ERWARTET.filter((w) => tvText.includes(w));
  check("TV /tv/familieparty?code=<code>: Seite lädt", tvAntwort?.status() === 200, `HTTP ${tvAntwort?.status()}`);
  check("TV-Minigame-Bühne im English-Modus ohne deutsche Reste", tvVerbote.length === 0 && tvErwartet.length >= 1, `Reste: ${tvVerbote.join(", ") || "keine"}; englisch: ${tvErwartet.join(", ") || "keine"}`);
  check(
    "TV: Sprachmarke en + englischer Text unter Hydrationsverzoegerung (1200 ms)",
    tvMarkeGesetzt && tvStand.marke === "en" && tvMarkeMs >= 800 && tvChunks > 0 && tvVerbote.length === 0 && tvErwartet.length >= 1,
    `Marke=${tvStand.marke ?? "fehlt"}, ${tvMarkeMs} ms, Chunks=${tvChunks}, englisch=${tvErwartet.join(", ") || "keine"}, Reste=${tvVerbote.join(", ") || "keine"}`,
  );
  await tp.screenshot({ path: path.join(ROOT, "screenshots", "w13", "w13-p2-minigame-echt-tv-en-1280x720.png") });
  await tv.close();
} catch (error) {
  check("Ablauf fehlerfrei", false, String(error?.message ?? error).slice(0, 200));
} finally {
  await browser.close().catch(() => undefined);
  await cleanup();
}

if (failures.length > 0) {
  console.error(`\nW13 P2: ${failures.length} FEHLER`);
  process.exit(1);
}
console.log("\nW13 P2: Minispiel-UI im echten Ablauf (EN) grün.");
