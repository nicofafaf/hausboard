#!/usr/bin/env node
/**
 * HausBoard Activity – Schritt 1: Netflix-Verbindung & Salon-Teams.
 *
 * Geprüft auf echten Viewport-Größen (TV 1280×450, 1280×720, 1920×1080;
 * Handy 390×844):
 *  - TV öffnet die Lobby: QR zeigt direkt auf /verbinden?code=XXXX, Code groß.
 *  - Handy A tritt über den Link bei, lädt neu und öffnet den Link erneut:
 *    genau eine Person mit gespeichertem Namen, kein zweiter Geist.
 *  - Vier Handys sind verbunden; das Admin-Handy (erstes Handy) drückt
 *    „Zufällig mischen“ bei 2 Teams: exakt 2 pro Salon-Team
 *    (Wettmeister, Kleine Flamme). TV zeigt alles ohne Scrollen/Überlappen.
 *  - Admin-Handy fügt einen Gast ohne Handy hinzu: Gast erscheint im Team
 *    (ohne Live-Punkt), „Partie starten“ bleibt voll bedienbar.
 *  - Handy-Steuerleiste: Ziele ≥ 44 px, Text ≥ 16 px.
 *
 * Aufruf: node scripts/activity-schritt1-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-schritt1");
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

async function messeLobby(tv) {
  return tv.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const R = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const kreuzt = (a, b, t = 1) =>
      Math.min(a.r, b.r) - Math.max(a.l, b.l) > t && Math.min(a.b, b.b) - Math.max(a.t, b.t) > t;
    const ausserhalb = (r) => r.l < -1 || r.t < -1 || r.r > vw + 1 || r.b > vh + 1;
    const root = document.querySelector(".act-salon");
    const bloecke = {};
    for (const [key, sel] of [
      ["kopf", ".act-salon__kopf"],
      ["qr", "[data-act-lobby-qr]"],
      ["code", "[data-act-lobby-code-value]"],
      ["anzahl", ".act-salon__anzahl"],
      ["aktionen", ".act-salon__aktionen"],
      ["teams", ".act-salon__teams"],
    ]) {
      const el = document.querySelector(sel);
      if (el && vis(el)) bloecke[key] = R(el);
    }
    const namen = Object.keys(bloecke);
    const blockOverlaps = [];
    for (let i = 0; i < namen.length; i++) {
      for (let j = i + 1; j < namen.length; j++) {
        const a = namen[i];
        const b = namen[j];
        // „teams“ darf innerhalb des Rasters neben „aktionen“ liegen, aber nicht überlappen.
        if (kreuzt(bloecke[a], bloecke[b], 2)) blockOverlaps.push([a, b]);
      }
    }
    const teamEls = [...document.querySelectorAll(".act-salon__team")].filter(vis);
    const teamRects = teamEls.map(R);
    const teamOverlaps = [];
    for (let i = 0; i < teamRects.length; i++) {
      for (let j = i + 1; j < teamRects.length; j++) {
        if (kreuzt(teamRects[i], teamRects[j], 1)) teamOverlaps.push([i, j]);
      }
    }
    const teamNamen = teamEls.map((el) => (el.querySelector(".act-salon__teamname")?.textContent || "").trim());
    const teamFiguren = teamEls.map((el) => el.querySelector("[data-act-salon-figur]")?.getAttribute("data-act-salon-figur") || "");
    const mitglieder = teamEls.map((el) => [...el.querySelectorAll("[data-act-player]")].map((p) => (p.querySelector(".act-salon__name")?.textContent || "").trim()));
    const spielerAusserhalb = [];
    teamEls.forEach((team, ti) => {
      const tr = R(team);
      for (const p of team.querySelectorAll("[data-act-player]")) {
        if (!vis(p)) continue;
        const pr = R(p);
        if (pr.l < tr.l - 1 || pr.r > tr.r + 1 || pr.t < tr.t - 1 || pr.b > tr.b + 1) {
          spielerAusserhalb.push({ team: ti, name: p.getAttribute("data-act-player-name"), rect: [Math.round(pr.l), Math.round(pr.t), Math.round(pr.r), Math.round(pr.b)], teamRect: [Math.round(tr.l), Math.round(tr.t), Math.round(tr.r), Math.round(tr.b)] });
        }
      }
    });
    const spieler = [...document.querySelectorAll("[data-act-player]")].filter(vis).map((p) => ({
      name: p.getAttribute("data-act-player-name"),
      team: p.getAttribute("data-act-player-team"),
      online: p.querySelector("[data-act-player-online]")?.getAttribute("data-act-player-online"),
      ohneHandy: p.querySelector("[data-act-player-online]")?.getAttribute("data-act-player-ohne-handy"),
    }));
    const btns = [...document.querySelectorAll(".act-salon button")].filter(vis);
    const btnRects = btns.map((b) => ({ txt: (b.textContent || "").trim(), ...R(b) }));
    const btnOverlaps = [];
    for (let i = 0; i < btnRects.length; i++) {
      for (let j = i + 1; j < btnRects.length; j++) {
        if (kreuzt(btnRects[i], btnRects[j], 1)) btnOverlaps.push([btnRects[i].txt, btnRects[j].txt]);
      }
    }
    const btnAusserhalb = btnRects.filter(ausserhalb).map((b) => b.txt);
    const font = (sel) => {
      const el = document.querySelector(sel);
      return el && vis(el) ? parseFloat(getComputedStyle(el).fontSize) : 0;
    };
    const fontSizes = {
      code: font(".act-salon__code"),
      team: font(".act-salon__teamname"),
      name: font(".act-salon__name"),
      teamCount: font(".act-salon__anzahlbtn"),
      zufall: font("[data-act-team-zufall]"),
      start: font("[data-act-lobby-start]"),
      anzahlText: font(".act-salon__anzahltext"),
    };
    const targets = btns.map((b) => ({ txt: (b.textContent || "").trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
    const startBtn = document.querySelector("[data-act-lobby-start]");
    const zufallBtn = document.querySelector("[data-act-team-zufall]");
    const btnTextClipped = btns
      .filter((b) => b.scrollWidth > b.clientWidth + 1)
      .map((b) => (b.textContent || "").trim());
    const kopfSichtbar = (() => {
      const k = document.querySelector(".act-salon__kopf");
      if (!k) return false;
      const r = k.getBoundingClientRect();
      const mitte = document.elementFromPoint(Math.round(r.left + 20), Math.round(r.top + r.height / 2));
      return !!mitte && (k.contains(mitte) || mitte === k);
    })();
    return {
      vw,
      vh,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      root: !!root,
      shuffle: root?.getAttribute("data-act-shuffle"),
      blockOverlaps,
      teamOverlaps,
      teamNamen,
      teamFiguren,
      mitglieder,
      spieler,
      spielerAusserhalb,
      btnOverlaps,
      btnAusserhalb,
      btnTextClipped,
      kopfSichtbar,
      fontSizes,
      targets,
      startEnabled: startBtn ? !startBtn.disabled : false,
      zufallEnabled: zufallBtn ? !zufallBtn.disabled : false,
      codeText: (document.querySelector("[data-act-lobby-code-value]")?.textContent || "").trim(),
      qrCount: document.querySelectorAll("[data-act-lobby-qr]").length,
    };
  });
}

async function handydaten(page) {
  return page.evaluate(() => {
    const btn = (sel) => document.querySelector(sel);
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      pfad: location.pathname,
      pickName: (document.querySelector("[data-act-pick-name]")?.textContent || "").trim(),
      adminBar: !!btn("[data-act-admin-bar]"),
      adminZufall: rect(btn("[data-act-admin-zufall]")),
      adminStart: rect(btn("[data-act-admin-start]")),
      adminCount: rect(btn("[data-act-admin-team-count='2']")),
      adminInput: rect(btn("[data-act-admin-gast-name]")),
      adminAdd: rect(btn("[data-act-admin-gast-add]")),
      adminFont: btn("[data-act-admin-zufall]") ? parseFloat(getComputedStyle(btn("[data-act-admin-zufall]")).fontSize) : 0,
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 260),
    };
  });
}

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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 160)}`));
  const ctxs = [];
  const handy = async (name) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    ctxs.push(ctx);
    await ctx.addInitScript((n) => {
      try {
        localStorage.setItem("hausboard_guest_name", n);
      } catch {}
    }, name);
    const page = await ctx.newPage();
    watch(page, `Handy ${name}`);
    return page;
  };

  try {
    const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: kit.states.TV_STATE, locale: "de-DE" });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

    // 1. TV öffnet die Lobby
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(400);
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(700);
    const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
    const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
    offen = { tv, code };
    check(
      "TV öffnet die Lobby: QR verlinkt direkt auf /verbinden?code=XXXX, der Code steht groß daneben.",
      /^\d{4}$/.test(code) && qrText === `${BASE}/verbinden?code=${code}` && (await tv.locator("[data-act-lobby-code-value]").isVisible()),
      { code, qrText },
    );
    const startLobby = await messeLobby(tv);
    check(
      "TV-Lobby bei 1280×720: zwei Salon-Teams (Wettmeister, Kleine Flamme) mit Figur, nichts scrollt oder überlappt.",
      startLobby.teamNamen.join("|") === "Wettmeister|Kleine Flamme" &&
        startLobby.teamFiguren.join("|") === "wettmeister|kleine-flamme" &&
        startLobby.blockOverlaps.length === 0 &&
        startLobby.teamOverlaps.length === 0 &&
        startLobby.btnOverlaps.length === 0 &&
        startLobby.btnAusserhalb.length === 0 &&
        startLobby.scrollW <= startLobby.vw &&
        startLobby.scrollH <= startLobby.vh,
      startLobby,
    );

    // 2. Handy A: Link öffnen, neu laden, Link erneut öffnen → genau einmal
    const handyA = await handy("Anna");
    await handyA.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await handyA.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await handyA.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const a1 = await handydaten(handyA);
    check(
      "Handy A tritt über /verbinden?code=XXXX bei und landet direkt in der Lobby mit gespeichertem Namen.",
      a1.pfad === `/activity/${code}` && a1.pickName === "Anna",
      a1,
    );
    await handyA.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await handyA.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const a2 = await handydaten(handyA);
    check("Handy A lädt neu: bleibt mit Namen Anna in derselben Lobby.", a2.pfad === `/activity/${code}` && a2.pickName === "Anna", a2);
    await handyA.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await handyA.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await handyA.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const a3 = await handydaten(handyA);
    await schlaf(600);
    const nachA = await tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
    const aSpieler = (nachA.players || []).filter((p) => p.name === "Anna");
    check(
      "Handy A öffnet den Link erneut: existiert am TV genau 1× mit gespeichertem Namen Anna (kein zweiter Geist).",
      a3.pfad === `/activity/${code}` && a3.pickName === "Anna" && aSpieler.length === 1 && (nachA.players || []).length === 1,
      { a3, spieler: (nachA.players || []).map((p) => p.name) },
    );

    // 3. Drei weitere Handys → vier verbunden
    const weitere = [
      ["Ben", await handy("Ben")],
      ["Clara", await handy("Clara")],
      ["Dora", await handy("Dora")],
    ];
    for (const [name, phone] of weitere) {
      await phone.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
      await phone.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await phone.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      const d = await handydaten(phone);
      check(`Handy ${name} tritt über den QR-Link bei und landet in der Lobby.`, d.pfad === `/activity/${code}` && d.pickName === name, d);
    }
    for (const [name, phone] of [["Anna", handyA], ...weitere]) {
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
      void name;
    }
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-player]").length === 4, null, { timeout: 12000 });
    await schlaf(400);

    // 4. Admin-Handy (erstes Handy = Anna) mischt bei 2 Teams
    const handyUi = await handydaten(handyA);
    check(
      "Admin-Steuerleiste erscheint am ersten Handy (Anna): Team-Anzahl, Zufällig mischen, Gast hinzufügen, Start.",
      handyUi.adminBar &&
        handyUi.adminZufall?.h >= 44 &&
        handyUi.adminStart?.h >= 44 &&
        handyUi.adminCount?.h >= 44 &&
        handyUi.adminInput?.h >= 44 &&
        handyUi.adminAdd?.h >= 44 &&
        handyUi.adminFont >= 16 &&
        handyUi.adminZufall?.w >= 44 &&
        handyUi.adminStart?.w >= 44,
      handyUi,
    );
    const vorher = await tv.evaluate(() => document.querySelectorAll("[data-act-player]").length);
    check("Vier Handys sind am TV verbunden.", vorher === 4, { vorher });
    await handyA.locator("[data-act-admin-zufall]").click();
    // Show-Moment: Der TV bekommt den Stand im 800-ms-Takt; dann läuft die
    // Einrast-Animation ~1,5 s, danach ist wieder Ruhe.
    const sahLaeuft = await tv
      .waitForFunction(() => document.querySelector(".act-salon")?.getAttribute("data-act-shuffle") === "laeuft", null, { timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    const waehrend = await messeLobby(tv);
    if (sahLaeuft) {
      await tv.waitForFunction(() => document.querySelector(".act-salon")?.getAttribute("data-act-shuffle") === "ruhe", null, { timeout: 5000 }).catch(() => {});
    }
    await schlaf(450);
    const nachMisch = await messeLobby(tv);
    check(
      "Admin drückt „Zufällig mischen“ bei 2 Teams: exakt 2 pro Salon-Team (Wettmeister, Kleine Flamme).",
      nachMisch.mitglieder.length === 2 &&
        nachMisch.mitglieder.every((liste) => liste.length === 2) &&
        nachMisch.teamNamen.join("|") === "Wettmeister|Kleine Flamme" &&
        nachMisch.mitglieder.flat().sort().join("|") === "Anna|Ben|Clara|Dora",
      { teamNamen: nachMisch.teamNamen, mitglieder: nachMisch.mitglieder, waehrend: waehrend.shuffle },
    );
    check(
      "„Zufällig mischen“ am TV: der Show-Moment läuft kurz (data-act-shuffle=laeuft) und rastet dann ein.",
      sahLaeuft && waehrend.shuffle === "laeuft" && nachMisch.shuffle === "ruhe",
      { sahLaeuft, waehrend: waehrend.shuffle, danach: nachMisch.shuffle },
    );

    // 5. TV-Layout bei drei Größen (nach dem Mischen, mit 4 Handys)
    for (const [w, h] of [
      [1280, 450],
      [1280, 720],
      [1920, 1080],
    ]) {
      await tv.setViewportSize({ width: w, height: h });
      await schlaf(450);
      const m = await messeLobby(tv);
      await tv.screenshot({ path: path.join(OUT, `lobby-${w}x${h}.png`) });
      check(
        `TV-Lobby bei ${w}×${h}: 2 Salon-Teams mit je 2 Personen, nichts scrollt, nichts überlappt, Text ≥ 28 px, Ziele ≥ 56 px.`,
        m.root &&
          m.codeText === code &&
          m.qrCount === 1 &&
          m.mitglieder.length === 2 &&
          m.mitglieder.every((liste) => liste.length === 2) &&
          m.blockOverlaps.length === 0 &&
          m.teamOverlaps.length === 0 &&
          m.btnOverlaps.length === 0 &&
          m.btnAusserhalb.length === 0 &&
          m.spielerAusserhalb.length === 0 &&
          m.scrollW <= m.vw &&
          m.scrollH <= m.vh &&
          Math.min(...Object.values(m.fontSizes)) >= 28 &&
          m.targets.every((b) => b.h >= 56),
        { blockOverlaps: m.blockOverlaps, teamOverlaps: m.teamOverlaps, btnOverlaps: m.btnOverlaps, btnAusserhalb: m.btnAusserhalb, spielerAusserhalb: m.spielerAusserhalb, fontSizes: m.fontSizes, targets: m.targets, scroll: [m.scrollW, m.scrollH, m.vw, m.vh] },
      );
    }
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(350);

    // 6. Admin-Handy fügt Gast ohne Handy hinzu
    await handyA.locator("[data-act-admin-gast-name]").fill("Oma");
    await handyA.locator("[data-act-admin-gast-add]").click();
    await tv.waitForFunction(
      () => [...document.querySelectorAll("[data-act-player]")].some((p) => p.getAttribute("data-act-player-name") === "Oma"),
      null,
      { timeout: 10000 },
    );
    await schlaf(500);
    const mitGast = await messeLobby(tv);
    const oma = mitGast.spieler.find((p) => p.name === "Oma");
    check(
      "Admin fügt Gast ohne Handy hinzu: Oma erscheint im Team, zählt nicht als verbundenes Handy (kein Live-Punkt).",
      Boolean(oma) && oma.ohneHandy === "true" && oma.online === "false" && mitGast.spieler.filter((p) => p.online === "true").length === 4,
      { oma, spieler: mitGast.spieler },
    );
    check(
      "„Partie starten“ bleibt mit Gast voll bedienbar (aktiv, im Bild, Fokus möglich).",
      mitGast.startEnabled === true && mitGast.btnAusserhalb.length === 0 && (await tv.locator("[data-act-lobby-start]").isVisible()),
      { startEnabled: mitGast.startEnabled },
    );
    for (const [w, h] of [
      [1280, 450],
      [1280, 720],
      [1920, 1080],
    ]) {
      await tv.setViewportSize({ width: w, height: h });
      await schlaf(400);
      const m = await messeLobby(tv);
      await tv.screenshot({ path: path.join(OUT, `lobby-gast-${w}x${h}.png`) });
      const zaehlung = m.mitglieder.map((l) => l.length).sort().join("/");
      check(
        `TV-Lobby mit Gast bei ${w}×${h}: 5 Personen (${zaehlung}), nichts scrollt oder überlappt, Text ≥ 28 px.`,
        m.spieler.length === 5 &&
          m.blockOverlaps.length === 0 &&
          m.teamOverlaps.length === 0 &&
          m.btnOverlaps.length === 0 &&
          m.btnAusserhalb.length === 0 &&
          m.btnTextClipped.length === 0 &&
          m.kopfSichtbar &&
          m.spielerAusserhalb.length === 0 &&
          m.scrollW <= m.vw &&
          m.scrollH <= m.vh &&
          Math.min(...Object.values(m.fontSizes)) >= 28,
        { spieler: m.spieler, btnTextClipped: m.btnTextClipped, kopfSichtbar: m.kopfSichtbar, blockOverlaps: m.blockOverlaps, teamOverlaps: m.teamOverlaps, btnAusserhalb: m.btnAusserhalb, spielerAusserhalb: m.spielerAusserhalb, fontSizes: m.fontSizes, scroll: [m.scrollW, m.scrollH, m.vw, m.vh] },
      );
    }
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(300);

    // 7. Handy-Layout 390×844 (Lobby + Admin-Leiste): kein waagerechtes Scrollen, Ziele ≥ 44 px
    for (const [name, phone] of [["Anna", handyA], ["Ben", weitere[0][1]]]) {
      const handyLayout = await phone.evaluate(() => {
        const root = document.querySelector(".act-hand");
        const btns = [...document.querySelectorAll(".act-hand button, .act-hand input")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        });
        const klein = btns
          .map((el) => ({ txt: (el.getAttribute("data-act-admin-zufall") !== null ? "Zufällig mischen" : el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }))
          .filter((b) => b.h < 44);
        const kleineSchrift = [...document.querySelectorAll(".act-hand button, .act-hand input, .act-hand p, .act-hand h1")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && parseFloat(cs.fontSize) < 16;
          })
          .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 24), size: parseFloat(getComputedStyle(el).fontSize) }));
        return {
          scrollW: document.documentElement.scrollWidth,
          vw: innerWidth,
          root: !!root,
          klein,
          kleineSchrift,
        };
      });
      await phone.screenshot({ path: path.join(OUT, `handy-${name.toLowerCase()}-390x844.png`), fullPage: false });
      check(
        `Handy ${name} bei 390×844: Text ≥ 16 px, Ziele ≥ 44 px, kein waagerechtes Scrollen.`,
        handyLayout.root && handyLayout.scrollW <= handyLayout.vw && handyLayout.klein.length === 0 && handyLayout.kleineSchrift.length === 0,
        handyLayout,
      );
    }

    // 8. Partie starten bleibt bedienbar: Fokus auf „Start“ + OK/Enter startet die Partie.
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    const gestartet = await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 12000 }).then(() => true).catch(() => false);
    check("„Partie starten“ am TV per Fokus + Enter startet die Partie mit 5 Personen.", gestartet);
    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Schritt 1: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Schritt 1: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Schritt 1: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-schritt1-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
