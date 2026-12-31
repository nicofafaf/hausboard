#!/usr/bin/env node
/**
 * Activity: Scan-Kopplung Handy ↔ TV.
 *
 * Geprüft wird der ganze Weg: QR-Inhalt am TV, Ziel-URL am Handy, Handy mit
 * TV-Geräte-Cookie (Testhandy), Kamera-App/Frischer Browser ohne Namen,
 * „Neue Partie“ nach „Lobby schließen“: Das gescannte Handy bleibt verbunden
 * und folgt der neuen Lobby, statt im Verbinden-Fenster zu landen. Es erscheint
 * nie „Mit dem TV verbinden“ oder „Am Fernseher öffnen“.
 *
 * Aufruf: node scripts/activity-scan-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-scan");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let kit = null;
let browser = null;
let offen = null;
const schliesse = (tv, code) =>
  tv
    .evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
      return res.ok;
    }, code)
    .catch(() => false);

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "selina" } });
  const BASE = kit.base;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu"],
    env: launchEnv,
  });
  const pageerrors = [];
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 140)}`));
  const ctxs = [];
  try {
    const ctxTv = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: kit.states.TV_STATE,
      locale: "de-DE",
    });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 30000 });
    await schlaf(350);
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);

    const lese = async () =>
      tv.evaluate(() => {
        const img = document.querySelector("[data-act-lobby-qr]");
        const src = img?.getAttribute("src") ?? "";
        return {
          code: (document.querySelector("[data-act-lobby-code-value]")?.textContent || "").replace(/\D/g, "").slice(0, 4),
          src,
          qrGeladen: img ? img.naturalWidth > 100 : false,
        };
      });
    const erste = await lese();
    offen = { tv, code: erste.code };
    const qrText = decodeURIComponent((erste.src.split("text=")[1] ?? "").split("&")[0] ?? "");
    check("TV: QR-Code geladen, 4-stelliger Code sichtbar.", erste.qrGeladen && /^\d{4}$/.test(erste.code), erste);
    check(
      "QR-Inhalt am TV: genau /verbinden?code=CODE mit dem Code der Lobby.",
      qrText === `${BASE}/verbinden?code=${erste.code}`,
      { qrText, erwartet: `${BASE}/verbinden?code=${erste.code}` },
    );
    await tv.screenshot({ path: path.join(OUT, "01-tv-lobby-1280x720.png") });

    // 1. Testhandy mit TV-Geräte-Cookie (Nico hat am selben Handy schon TV-Seiten geöffnet).
    const ctxTvHandy = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: kit.states.TV_STATE,
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
    });
    ctxs.push(ctxTvHandy);
    const tvHandy = await ctxTvHandy.newPage();
    watch(tvHandy, "Testhandy mit TV-Cookie");
    await tvHandy.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tvHandy.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await tvHandy.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const tvHandyUi = await tvHandy.evaluate(() => ({
      pfad: location.pathname,
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 260),
      pick: !!document.querySelector("[data-act-pick]"),
      name: document.querySelector("[data-act-pick-name]")?.textContent?.trim(),
      nameFeld: !!document.querySelector("[data-verbinden-name-input]"),
    }));
    check(
      "Handy mit TV-Cookie scannt QR: landet direkt in /activity/CODE, kein Umweg über /tv oder „Dein Name“.",
      tvHandyUi.pfad === `/activity/${erste.code}` && tvHandyUi.pick && !tvHandyUi.nameFeld && tvHandyUi.name === "Gast" &&
        !/Mit dem TV verbinden|TV verbinden|Am Fernseher öffnen|Dein Name/.test(tvHandyUi.text),
      tvHandyUi,
    );
    await tvHandy.screenshot({ path: path.join(OUT, "02-handy-nach-scan-390x844.png") });
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-lobby-code] [data-act-player]").length === 1, null, { timeout: 10000 });

    // 2. Kamera-App/Frischer Browser mit gemerktem Gastnamen: sofort verbunden.
    const ctxKamera = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
    });
    ctxs.push(ctxKamera);
    const kamera = await ctxKamera.newPage();
    watch(kamera, "Kamera-Scan");
    await kamera.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard_guest_name", "Nico");
      } catch {}
    });
    await kamera.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await kamera.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await kamera.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const kameraUi = await kamera.evaluate(() => ({
      pfad: location.pathname,
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 260),
      pick: !!document.querySelector("[data-act-pick]"),
      name: document.querySelector("[data-act-pick-name]")?.textContent?.trim(),
    }));
    check(
      "Kamera-App/Link im Browser: QR öffnet /activity/CODE sofort, ohne Namen und ohne „TV verbinden“.",
      kameraUi.pfad === `/activity/${erste.code}` && kameraUi.pick && kameraUi.name === "Nico" &&
        !/Mit dem TV verbinden|TV verbinden|Dein Name|Am Fernseher öffnen/.test(kameraUi.text),
      kameraUi,
    );
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-lobby-code] [data-act-player]").length === 2, null, { timeout: 10000 });

    // 3. Lobby schließen, dann „Neue Partie“: beide Handys bleiben verbunden und folgen.
    // (Die Team-Lobby hat keinen eigenen Schließen-Knopf; geschlossen wird über die TV-Leitung.)
    const geschlossen = await schliesse(tv, erste.code);
    await tv.reload({ waitUntil: "domcontentloaded" });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 });
    await tvHandy.waitForURL(/\/verbinden\?beendet=1/, { timeout: 8000 });
    const beendetText = (await tvHandy.locator("body").innerText()).replace(/\s+/g, " ").trim();
    await tvHandy.screenshot({ path: path.join(OUT, "03-verbinden-beendet-390x844.png") });
    check(
      "Nach dem Schließen der Lobby: Das Handy zeigt die klare Meldung „Die Lobby ist beendet.“ (kein „TV verbinden“).",
      geschlossen && /Die Lobby ist beendet\./.test(beendetText) && !/Mit dem TV verbinden|TV verbinden/.test(beendetText),
      beendetText.slice(0, 180),
    );

    await schlaf(300);
    offen = { tv, code: erste.code };
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);
    const zweite = await lese();
    offen = { tv, code: zweite.code };
    const qrText2 = decodeURIComponent((zweite.src.split("text=")[1] ?? "").split("&")[0] ?? "");
    check("Neue Partie: neuer Code, neuer QR-Inhalt.", zweite.code !== erste.code && qrText2 === `${BASE}/verbinden?code=${zweite.code}`, { alt: erste.code, neu: zweite.code, qrText2 });

    await tvHandy.waitForURL(new RegExp(`/activity/${zweite.code}$`), { timeout: 12000 });
    await kamera.waitForURL(new RegExp(`/activity/${zweite.code}$`), { timeout: 12000 });
    await tvHandy.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 12000 });
    await kamera.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 12000 });
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-lobby-code] [data-act-player]").length === 2, null, { timeout: 12000 });
    const folge = await tvHandy.evaluate(() => ({
      pfad: location.pathname,
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 200),
      pick: !!document.querySelector("[data-act-pick]"),
    }));
    await tvHandy.screenshot({ path: path.join(OUT, "04-handy-neue-partie-390x844.png") });
    await tv.screenshot({ path: path.join(OUT, "05-tv-neue-partie-1280x720.png") });
    check(
      "„Neue Partie“: Das gescannte Handy folgt automatisch in die neue Lobby (kein Verbinden-Fenster, kein „TV verbinden“).",
      folge.pfad === `/activity/${zweite.code}` && folge.pick &&
        !/Mit dem TV verbinden|TV verbinden|Die Lobby ist beendet|Dein Name/.test(folge.text),
      folge,
    );
    const lobbyNeu = await tv.evaluate(async (c) => {
      const s = await (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json();
      return { players: s.players.map((p) => p.name), closed: s.closed };
    }, zweite.code);
    check(
      "TV-Lobby der neuen Partie: beide gescannten Handys sind als Spieler da (Nico und Gast).",
      !lobbyNeu.closed && lobbyNeu.players.includes("Nico") && lobbyNeu.players.includes("Gast") && lobbyNeu.players.length === 2,
      lobbyNeu,
    );
  } catch (error) {
    check("Scan-Kopplung: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 800));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Scan-Kopplung: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Scan-Kopplung: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 800));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-scan-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
