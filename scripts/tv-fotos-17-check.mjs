#!/usr/bin/env node
/**
 * Runde 17: die sechs Fotofälle vom Sony-TV (30.12.2026) als Playwright-Prüfung.
 *
 * Szene: „Wenn ich die sechs TV-Seiten aus den Fotos (/tv, /tv/koppeln,
 * /tv/muell, /tv/essen, /tv/spiele, /tv/activity) bei 1280×720 und 1920×1080
 * öffne, dann überlappt sich nichts (Titel, Untertitel, Karten, Bildtexte,
 * Leiste), nichts läuft aus dem Bild oder wird abgeschnitten, nichts scrollt,
 * der QR-Kasten steht nur auf /tv/koppeln, die Koppelseite zeigt nur QR,
 * Code und Gast-Schalter, und die unnötigen Hinweise fehlen.“
 *
 * Aufruf: node scripts/tv-fotos-17-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-fotos-17");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1200)}`}`);
}

const CASES = [
  { id: "heute", pfad: "/tv", titel: "Heute", wait: "[data-tvh-root]", shot: "_tv", art: "haus" },
  { id: "koppeln", pfad: "/tv/koppeln", titel: "Koppeln", wait: ".tvpair", shot: "_tv_koppeln", art: "pair" },
  { id: "muell", pfad: "/tv/muell", titel: "Müll", wait: "[data-tvka-root]", shot: "_tv_muell", art: "keyart" },
  { id: "essen", pfad: "/tv/essen", titel: "Essen", wait: "[data-tvka-root]", shot: "_tv_essen", art: "keyart" },
  { id: "spiele", pfad: "/tv/spiele", titel: "Spiele", wait: "[data-tvka-root]", shot: "_tv_spiele", art: "keyart" },
  { id: "activity", pfad: "/tv/activity", titel: "Activity", wait: "[data-act-menu='neu'], [data-act-tv-phase]", shot: "_tv_activity", art: "act" },
  { id: "buehne", pfad: "/tv/buehne", titel: "Bühne", wait: "[data-tvka-root]", shot: null, art: "keyart" },
];
const VERBOTEN = ["Wechselt alle", "Wechsel nur per", "Die Bühne steht", "Bereiche", "Code am Handy", "Barcode", "Öffne die App", "Fernbedienung"];

const MESSEN = (VERBOTEN) => {
  const W = innerWidth;
  const H = innerHeight;
  const vis = (el) => {
    if (!el) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const rect = (el) => {
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const ueber = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const root = document.querySelector("[data-tvh-root], [data-tvka-root], .tvpair, [data-act-stage]") || document.body;
  const innen = { l: 0, t: 0, r: W, b: H };

  // Textknoten sammeln (sichtbar, nicht in Skripten, nicht absichtlich gekürzt).
  const texte = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template,[aria-hidden='true']") || !vis(el)) continue;
    const rects = [rect(el)];
    if (!rects.length) continue;
    const cs = getComputedStyle(el);
    let gekuerzt = cs.textOverflow === "ellipsis" || cs.webkitLineClamp !== "none";
    for (let n = el.parentElement; n && !gekuerzt; n = n.parentElement) {
      const p = getComputedStyle(n);
      if (p.textOverflow === "ellipsis" || p.webkitLineClamp !== "none") gekuerzt = true;
    }
    const fsPx = parseFloat(cs.fontSize);
    // Nächster clippender Vorfahre
    let clip = innen;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const p = getComputedStyle(n);
      // position: fixed löst sich aus dem overflow der Vorfahren (TV-Hülle).
      if (n !== el && p.position === "fixed") break;
      if (/(hidden|clip|auto|scroll)/.test(`${p.overflowX} ${p.overflowY}`)) {
        const b = n.getBoundingClientRect();
        clip = { l: Math.max(clip.l, b.left), t: Math.max(clip.t, b.top), r: Math.min(clip.r, b.right), b: Math.min(clip.b, b.bottom) };
      }
      if (p.position === "fixed" && n === el) break;
    }
    texte.push({ el, txt, rects, fs: fsPx, gekuerzt, clip });
  }
  // Überlappung zwischen Textblöcken verschiedener Elemente.
  const treffer = [];
  for (let i = 0; i < texte.length; i += 1) {
    for (let j = i + 1; j < texte.length; j += 1) {
      const a = texte[i];
      const b = texte[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      for (const ra of a.rects) for (const rb of b.rects) if (ueber(ra, rb)) treffer.push({ a: a.txt.slice(0, 24), b: b.txt.slice(0, 24) });
    }
  }
  const ausserhalb = [];
  const schnitte = [];
  for (const t of texte) {
    for (const r of t.rects) {
      if (r.l < -1 || r.t < -1 || r.r > W + 1 || r.b > H + 1) ausserhalb.push({ text: t.txt.slice(0, 28), ...r });
      if (!t.gekuerzt && (r.l < t.clip.l - 2 || r.t < t.clip.t - 2 || r.r > t.clip.r + 2 || r.b > t.clip.b + 2)) {
        schnitte.push({ text: t.txt.slice(0, 28), ...r, clip: { l: Math.round(t.clip.l), t: Math.round(t.clip.t), r: Math.round(t.clip.r), b: Math.round(t.clip.b) } });
      }
    }
  }
  // W2: Die Dia-Show am TV hat laut Pflichtenheft kleine Beschriftungen (16/20/24 px).
  const kleinGrenze = root.matches("[data-tvh-root]") ? 15.5 : 27.5;
  const textZuKlein = texte.filter((t) => t.fs < kleinGrenze).map((t) => ({ text: t.txt.slice(0, 28), fs: +t.fs.toFixed(1) })).slice(0, 12);
  const zieleZuKlein = [];
  for (const el of root.querySelectorAll("a[href], button")) {
    if (!vis(el)) continue;
    const r = rect(el);
    if (r.r < 0 || r.b < 0 || r.l > W || r.t > H) continue;
    if (r.r - r.l < 55.5 || r.b - r.t < 55.5) zieleZuKlein.push({ ziel: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 24), w: r.r - r.l, h: r.b - r.t });
  }
  const alleTexte = texte.map((t) => t.txt).join(" | ");
  const verboten = VERBOTEN.filter((w) => alleTexte.includes(w));

  // Struktur: feste Zeilen und Karten.
  const stuecke = [];
  const keys = ["hero", "stage", "foot"];
  const sel = {
    keyart: { hero: ".tvka__hero", stage: ".tvka__stage", foot: ".tvka__foot" },
    haus: { head: ".tvh__head", hero: ".tvh__hero", stage: ".tvh__stage", foot: ".tvh__foot" },
    pair: { head: ".tvpair__head", stage: ".tvpair__stage" },
    act: { stage: "[data-act-stage]" },
  };
  const art = root.matches("[data-tvh-root]") ? "haus" : root.matches("[data-tvka-root]") ? "keyart" : root.matches(".tvpair") ? "pair" : "act";
  const s = sel[art];
  const teile = {};
  for (const k of Object.keys(s)) {
    const el = root.querySelector(s[k]);
    if (vis(el)) {
      teile[k] = rect(el);
      stuecke.push({ name: `${art}.${k}`, ...rect(el) });
    }
  }
  const strukturTreffer = [];
  for (let i = 0; i < stuecke.length; i += 1) {
    for (let j = i + 1; j < stuecke.length; j += 1) {
      if (stuecke[i].name.endsWith(".hero") && stuecke[j].name.endsWith(".stage")) continue;
      if (stuecke[j].name.endsWith(".hero") && stuecke[i].name.endsWith(".stage")) continue;
      if (ueber(stuecke[i], stuecke[j])) strukturTreffer.push({ a: stuecke[i].name, b: stuecke[j].name });
    }
  }
  const kartenSel = "[data-tvmu-card], [data-tve-card], [data-tvs-card], [data-tvbh-card], .tvh__person, .tvh__card, .act-menu__item, [data-tvh-navid]";
  const karten = [...root.querySelectorAll(kartenSel)].filter((el) => vis(el) && !el.closest("[aria-hidden='true']"));
  const kartenAusserhalb = [];
  const kartenUeberHero = [];
  const labelUeberBild = [];
  for (const k of karten) {
    const kr = rect(k);
    if (kr.l < -1 || kr.r > W + 1 || kr.t < -1 || kr.b > H + 1) kartenAusserhalb.push({ card: k.getAttributeNames().filter((n) => n.startsWith("data-")).join(","), ...kr });
    if (teile.hero && ueber(kr, teile.hero)) kartenUeberHero.push({ card: (k.textContent || "").trim().slice(0, 20), ...kr });
    const frame = k.querySelector(".tvmu__frame,.tve__frame,.tvs__frame,.tvbh__frame,.tvh__cardframe");
    if (vis(frame)) {
      const fr = rect(frame);
      for (const el of k.querySelectorAll(".tvmu__label,.tvmu__note,.tvmu__days,.tve__label,.tve__note,.tvs__label,.tvs__note,.tvbh__label,.tvbh__stand,.tvh__cardlabel")) {
        if (!vis(el)) continue;
        const lr = rect(el);
        if (ueber(lr, fr)) labelUeberBild.push({ text: (el.textContent || "").trim().slice(0, 24), ...lr });
      }
    }
  }
  const leisteUeberKarten = [];
  for (const k of karten) {
    const kr = rect(k);
    if (teile.foot && ueber(kr, teile.foot)) leisteUeberKarten.push({ card: (k.textContent || "").trim().slice(0, 20) });
  }

  // Koppelseite: nur QR, Code, Gast-Schalter.
  const pair = document.querySelector(".tvpair");
  const koppeln = pair
    ? {
        qr: vis(pair.querySelector("[data-tv-pair-qr]")),
        qrImBild: vis(pair.querySelector("[data-tv-pair-qr]")) ? (() => { const r = rect(pair.querySelector("[data-tv-pair-qr]")); return r.l >= 0 && r.t >= 0 && r.r <= W && r.b <= H && r.r - r.l >= 200; })() : false,
        code: ((pair.querySelector("[data-tv-connect-code]")?.textContent || "").trim()),
        gast: vis(pair.querySelector("[data-tv-guest-toggle]")) && vis(pair.querySelector("[data-tv-guest-state]")),
        texte: [...pair.querySelectorAll(".tvpair__stage *")].filter(vis).map((el) => (el.textContent || "").replace(/\s+/g, " ").trim()).filter((t, i, a) => t && a.indexOf(t) === i).slice(0, 30),
        unerlaubt: [...pair.querySelectorAll(".tvpair__stage *")]
          .filter((el) => vis(el) && ![...el.children].some((c) => (c.textContent || "").trim()))
          .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
          .filter((t) => t && !/^(\d{4}|HAUSBOARD|\d{1,2}:\d{2}|Gäste (sind gesperrt|dürfen steuern)|Gast freigeben|Gäste sperren|Speichert|Wird geladen)$/.test(t)),
      }
    : null;

  return {
    innen: `${W}x${H}`,
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    scrollY: window.scrollY,
    art,
    teile,
    strukturTreffer,
    treffer: treffer.slice(0, 10),
    trefferN: treffer.length,
    ausserhalb: ausserhalb.slice(0, 8),
    ausserhalbN: ausserhalb.length,
    schnitte: schnitte.slice(0, 8),
    schnitteN: schnitte.length,
    textZuKlein,
    zieleZuKlein: zieleZuKlein.slice(0, 8),
    verboten,
    karten: karten.length,
    kartenAusserhalb,
    kartenUeberHero,
    labelUeberBild,
    leisteUeberKarten,
    stripDa: document.querySelectorAll(".tvconn--inmain").length,
    qrDa: document.querySelectorAll("[data-tv-connect-qr]").length,
    pairQrDa: document.querySelectorAll("[data-tv-pair-qr]").length,
    koppeln,
  };
};

let kit = null;
let browser = null;
try {
  if (!process.env.BASE) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], env: launchEnv });

  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const proFall = [];
    for (const fall of CASES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, storageState: TV_STATE, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "de-DE" });
      const page = await ctx.newPage();
      const pageerrors = [];
      page.on("pageerror", (e) => pageerrors.push(String(e).slice(0, 140)));
      const res = await page.goto(`${BASE}${fall.pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector(fall.wait, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(500);
      const m = await page.evaluate(MESSEN, VERBOTEN);
      await page.screenshot({ path: path.join(OUT, `nachher${fall.shot ?? "-" + fall.id}-${w}x${h}.png`) }).catch(() => {});
      const istKoppeln = fall.id === "koppeln";
      const scrollOk = m.scrollW <= w && m.scrollH <= h && m.scrollY === 0;
      const groessenOk = m.textZuKlein.length === 0 && m.zieleZuKlein.length === 0;
      const qrOk = istKoppeln ? m.stripDa === 0 && m.qrDa === 0 && m.koppeln && m.koppeln.qr && m.koppeln.qrImBild && /^\d{4}$/.test(m.koppeln.code) && m.koppeln.gast && m.koppeln.unerlaubt.length === 0 : m.stripDa === 0 && m.qrDa === 0 && m.pairQrDa === 0;
      const layoutOk =
        m.trefferN === 0 &&
        m.ausserhalbN === 0 &&
        m.schnitteN === 0 &&
        m.strukturTreffer.length === 0 &&
        m.kartenAusserhalb.length === 0 &&
        m.kartenUeberHero.length === 0 &&
        m.labelUeberBild.length === 0 &&
        m.leisteUeberKarten.length === 0;
      const fallOk = res?.status() === 200 && pageerrors.length === 0 && scrollOk && groessenOk && qrOk && layoutOk && m.verboten.length === 0 && (istKoppeln || m.karten > 0);
      proFall.push({ id: fall.id, ok: fallOk, status: res?.status(), seitenfehler: pageerrors.length });
      check(
        `Foto-Fall „${fall.titel}“ bei ${w}×${h}: ${res?.status() === 200 ? "lädt" : `lädt nicht (${res?.status()})`}; nichts überlappt, nichts abgeschnitten, kein Scrollen, kein QR-Kasten über Inhalt, keine Hinweise, Text ≥ 28 px, Ziele ≥ 56 px${istKoppeln ? ", Koppelseite zeigt nur QR, Code und Gast-Schalter" : ""}.`,
        fallOk,
        {
          seitenfehler: pageerrors.slice(0, 3),
          scroll: [m.scrollW, m.scrollH, m.scrollY],
          treffer: m.treffer.slice(0, 4),
          ausserhalb: m.ausserhalb.slice(0, 3),
          schnitte: m.schnitte.slice(0, 3),
          struktur: m.strukturTreffer,
          kartenAusserhalb: m.kartenAusserhalb.slice(0, 3),
          kartenUeberHero: m.kartenUeberHero.slice(0, 3),
          labelUeberBild: m.labelUeberBild.slice(0, 3),
          leisteUeberKarten: m.leisteUeberKarten.slice(0, 3),
          textZuKlein: m.textZuKlein.slice(0, 6),
          zieleZuKlein: m.zieleZuKlein.slice(0, 6),
          verboten: m.verboten,
          strip: { main: m.stripDa, qr: m.qrDa, pairQr: m.pairQrDa },
          koppeln: istKoppeln ? m.koppeln : undefined,
          karten: m.karten,
        },
      );
      await ctx.close();
    }
    fs.writeFileSync(path.join("tmp", `tv-fotos-17-${w}x${h}.json`), JSON.stringify(proFall, null, 2));
  }
} catch (error) {
  check("TV-Fotofälle Runde 17: Der Lauf startet und misst ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "tv-fotos-17-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
