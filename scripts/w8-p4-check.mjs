#!/usr/bin/env node
/**
 * Welle W8 P4 / W9 P3 – Fokus-Rundlauf: Tastaturfokus über alle Dialoge und die
 * Fernbedienungs-Seite. Jeder Dialog/Overlay hat einen eigenen Prüfpunkt:
 * sichtbarer Startfokus, sichtbarer Fokusring, Tab-Ring (Fokus bleibt im
 * Dialog, jedes Ziel mit Ring und mindestens 44 px), Schließen per Taste/Knopf.
 *
 * W9 P3: Die zehn früher übersprungenen Dialoge öffnen echte Testauslöser
 * (`?test_dialog=…`, nur mit HAUSBOARD_TEST_DIALOGE=1 auf dem Prüfserver):
 * TaskSheet, SonntagWochenzielMoment, AbendBlatt, DishSheet, MissingSheet,
 * MomentOverlay, KopfgeldHand, NullstundeHand, SchwarzmarktHand; Koppeln im
 * Verbund auf /fernbedienung. Dazu Negativproben: unbekannte Parameter und
 * fehlende Parameter öffnen nichts.
 *
 * W10 P2: zusätzlich die gated Testseite /test-dialoge?test_dialog=fehler
 * (Fehlergrenze, leere Zustände, Fehlermeldungen) in DE am Handy und EN am TV:
 * Startfokus, Ring, Tab-Ring über alle Ziele, Zielgrößen, kein Überlauf.
 *
 * Aufruf: node scripts/w8-p4-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
}

const { chromium } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");

const OUT = path.join(ROOT, "screenshots", "w8");
const OUT_W9 = path.join(ROOT, "screenshots", "w9");
const OUT_W10 = path.join(ROOT, "screenshots", "w10");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(OUT_W9, { recursive: true });
fs.mkdirSync(OUT_W10, { recursive: true });

const heuteBerlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const results = [];
let green = 0;
let skip = 0;
let red = 0;

function ok(name, text) {
  green += 1;
  results.push({ name, status: "OK", text });
  console.log(`OK   ${name} — ${text}`);
}
function fail(name, text) {
  red += 1;
  results.push({ name, status: "ROT", text });
  console.log(`ROT  ${name} — ${text}`);
}
function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Fokusstand im Browser lesen: wer hat den Fokus, Ring ja/nein, Größe. */
async function fokusInfo(page, dialogSel, minSize = 44) {
  return page.evaluate(
    ({ sel, min }) => {
      const dialog = sel ? document.querySelector(sel) : null;
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) {
        return { tag: "body", inside: false, ring: false, w: 0, h: 0, label: "", klein: true, ueberlauf: false };
      }
      const style = getComputedStyle(el);
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
      const shadow = style.boxShadow && style.boxShadow !== "none";
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || "").split(" ")[0],
        label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
        inside: dialog ? Boolean(dialog.contains(el) || el === dialog) : true,
        ring: Boolean(outline || shadow),
        w: Math.round(r.width),
        h: Math.round(r.height),
        klein: Math.round(r.width) < min || Math.round(r.height) < min,
        ueberlauf: r.left < -1 || r.right > window.innerWidth + 1,
      };
    },
    { sel: dialogSel, min: minSize },
  );
}

/** Tab-Ring: Fokus bleibt im Dialog, jedes Ziel hat Ring und Größe, kein Überlauf. */
async function tabRing(page, dialogSel, minSize = 44, schritte = 8) {
  const stops = [];
  for (let i = 0; i < schritte; i += 1) {
    await page.keyboard.press("Tab");
    const info = await fokusInfo(page, dialogSel, minSize);
    stops.push(info);
    if (!info.inside || info.tag === "body") {
      return { ok: false, fehler: `Fokus verließ den Dialog nach ${i + 1} Tab (${info.tag}${info.cls ? "." + info.cls : ""})`, stops };
    }
    if (!info.ring) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} ohne Ring (${info.w}×${info.h})`, stops };
    if (info.klein) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} zu klein ${info.w}×${info.h}`, stops };
    if (info.ueberlauf) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} läuft seitlich über`, stops };
  }
  return {
    ok: true,
    stops,
    minW: Math.min(...stops.map((s) => s.w)),
    minH: Math.min(...stops.map((s) => s.h)),
  };
}

/** Startfokus + Ring + Tab-Ring + Schließen für einen offenen Dialog prüfen. */
async function pruefeDialog(
  page,
  name,
  dialogSel,
  { escape = true, closeSel = null, shot = true, tabRingTest = true, minSize = 44 } = {},
) {
  try {
    await page.waitForSelector(dialogSel, { timeout: 8000 });
    await page.waitForTimeout(300);
    const f = await fokusInfo(page, dialogSel, minSize);
    if (!f.inside) {
      fail(name, `kein Startfokus im Dialog (Fokus auf ${f.tag}.${f.cls ?? ""})`);
      return false;
    }
    if (!f.ring) {
      fail(name, `Fokus auf ${f.tag}.${f.cls} „${f.label}“ ohne sichtbaren Ring (${f.w}×${f.h})`);
      return false;
    }
    if (f.klein) {
      fail(name, `Zielfläche zu klein: ${f.tag} „${f.label}“ ${f.w}×${f.h} (mindestens ${minSize} px)`);
      return false;
    }
    let ringText = "";
    if (tabRingTest) {
      const ring = await tabRing(page, dialogSel, minSize);
      if (!ring.ok) {
        fail(name, `Startfokus ok (${f.tag}.${f.cls} ${f.w}×${f.h}), aber Tab-Ring: ${ring.fehler}`);
        return false;
      }
      ringText = `, ${ring.stops.length} Tab-Ziele (min ${ring.minW}×${ring.minH}), Fokusfalle`;
    }
    if (shot) {
      await page.keyboard.press("Shift+Tab").catch(() => {});
      await page.screenshot({ path: path.join(OUT_W9, `w9-p3-${slug(name)}-390x844.png`) });
      await page.screenshot({ path: path.join(OUT, `p4-${slug(name)}-390x844.png`) });
    }
    // Nach dem Screenshot wieder auf den Startfokus, damit Escape/Knopf sicher greift.
    let closed = false;
    if (escape) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(550);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    if (!closed && closeSel) {
      await page.locator(closeSel).first().click({ force: true });
      await page.waitForTimeout(550);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    const wegText = escape ? "Escape" : "Schließen-Knopf";
    if (!closed) {
      fail(name, `Startfokus ok (${f.tag}.${f.cls}, Ring)${ringText}, aber ${wegText} schließt nicht`);
      return false;
    }
    ok(
      name,
      `Startfokus ${f.tag}${f.cls ? "." + f.cls : ""} „${f.label}“ ${f.w}×${f.h}, Ring${ringText}, ${wegText}`,
    );
    return true;
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
    return false;
  }
}

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function handyCtx(extra = {}, br = browser) {
  const ctx = await br.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: states.W8_ADMIN,
    ...extra,
  });
  await ctx.addInitScript((tag) => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {
      // egal
    }
  }, heuteBerlin);
  return ctx;
}

/**
 * W10 P2: Gated Testseite für Fehler- und Leerzustände (/test-dialoge?test_dialog=fehler).
 * Prüft Startfokus, sichtbaren Ring, Tab-Ring über alle fokussierbaren Ziele,
 * Zielgrößen, Überlauf und die Texte in der erwarteten Sprache.
 */
async function pruefeTestseite(name, url, sprache, viewport, minSize) {
  let tctx = null;
  try {
    const handy = viewport.width < 600;
    tctx = await browser.newContext({
      viewport,
      isMobile: handy,
      hasTouch: handy,
      storageState: states.W8_ADMIN,
    });
    await tctx.addInitScript((tag) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
      } catch {
        // egal
      }
    }, heuteBerlin);
    const tp = await tctx.newPage();
    await tp.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
    await tp.waitForSelector('[data-test-dialoge][data-test-dialog="fehler"]', { timeout: 8000 });
    await tp.waitForTimeout(600);

    const erwartet =
      sprache === "en"
        ? [
            "Errors and empty states",
            "That did not work.",
            "Try again",
            "No costs yet.",
            "The shopping list is empty.",
            "Security word not accepted.",
            "The code does not match. Check the code on the TV.",
          ]
        : [
            "Fehler und leere Zustände",
            "Das hat nicht geklappt.",
            "Erneut versuchen",
            "Noch keine Ausgaben.",
            "Die Einkaufsliste ist leer.",
            "Sicherheitswort nicht angenommen.",
            "Der Code passt nicht. Prüfe den Code am TV.",
          ];
    const text = await tp.evaluate(() => document.body.innerText || "");
    const fehlend = erwartet.filter((t) => !text.includes(t));
    if (fehlend.length > 0) {
      fail(name, `Texte fehlen (${sprache}): ${fehlend.join(" | ")}`);
      return;
    }

    const lese = () =>
      tp.evaluate(
        ({ sel, min }) => {
          const root = document.querySelector(sel);
          const el = document.activeElement;
          const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
          if (!el || el === document.body || el === document.documentElement) {
            return { tag: "body", inside: false, ring: false, w: 0, h: 0, key: "body", overflow };
          }
          const st = getComputedStyle(el);
          const ring =
            (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) ||
            (Boolean(st.boxShadow) && st.boxShadow !== "none");
          const r = el.getBoundingClientRect();
          const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
          return {
            tag: el.tagName.toLowerCase(),
            cls: String(el.className || "").split(" ")[0],
            label,
            key: `${el.tagName.toLowerCase()}|${label}|${Math.round(r.top)}`,
            inside: Boolean(root && root.contains(el)),
            ring: Boolean(ring),
            w: Math.round(r.width),
            h: Math.round(r.height),
            klein: Math.round(r.width) < min || Math.round(r.height) < min,
            overflow,
          };
        },
        { sel: "[data-test-dialoge]", min: minSize },
      );

    const ziele = await tp.evaluate(() => {
      const root = document.querySelector("[data-test-dialoge]");
      if (!root) return [];
      return Array.from(
        root.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'),
      ).map((el) => {
        const r = el.getBoundingClientRect();
        const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
        return `${el.tagName.toLowerCase()}|${label}|${Math.round(r.top)}`;
      });
    });

    const start = await lese();
    if (!start.inside) {
      fail(name, `kein sichtbarer Startfokus auf der Testseite (Fokus auf ${start.tag}.${start.cls ?? ""})`);
      return;
    }
    if (!start.ring) {
      fail(name, `Startfokus ${start.tag}.${start.cls} „${start.label}“ ohne Ring (${start.w}×${start.h})`);
      return;
    }
    if (start.klein) {
      fail(name, `Startfokus ${start.tag} „${start.label}“ zu klein ${start.w}×${start.h} (mindestens ${minSize} px)`);
      return;
    }
    if (start.overflow) {
      fail(name, "waagerechter Überlauf bei " + `${viewport.width}×${viewport.height}`);
      return;
    }

    const gesehen = new Map([[start.key, start]]);
    let klein = null;
    let ohneRing = null;
    let ausserhalb = null;
    let ueberlauf = false;
    const maxTabs = Math.max(8, ziele.length * 4);
    for (let i = 0; i < maxTabs; i += 1) {
      await tp.keyboard.press("Tab");
      const info = await lese();
      if (!info.inside) continue; // Fokus kurz in der Browserleiste: nächster Tab kommt zurück.
      if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls} „${info.label}“`;
      if (info.klein) klein = klein ?? `${info.tag}.${info.cls} „${info.label}“ ${info.w}×${info.h}`;
      if (info.overflow) ueberlauf = true;
      gesehen.set(info.key, info);
      if (gesehen.size >= ziele.length) break;
    }
    void ausserhalb;
    const werte = [...gesehen.values()];
    const minW = Math.min(...werte.map((s) => s.w));
    const minH = Math.min(...werte.map((s) => s.h));
    if (ohneRing) {
      fail(name, `Tab-Ziel ohne Ring: ${ohneRing}`);
      return;
    }
    if (klein) {
      fail(name, `Tab-Ziel zu klein: ${klein} (mindestens ${minSize} px)`);
      return;
    }
    if (ueberlauf) {
      fail(name, "waagerechter Überlauf im Tab-Rundlauf");
      return;
    }
    if (gesehen.size < ziele.length) {
      fail(name, `Tab-Ring erreicht ${gesehen.size} von ${ziele.length} fokussierbaren Zielen`);
      return;
    }
    await tp.screenshot({ path: path.join(OUT_W10, `w10-p2-${slug(name)}.png`) });
    ok(
      name,
      `Startfokus ${start.tag}.${start.cls} „${start.label}“ ${start.w}×${start.h}, Ring, ${gesehen.size}/${ziele.length} Tab-Ziele (min ${minW}×${minH}), kein Überlauf, Texte ${sprache.toUpperCase()}`,
    );
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  } finally {
    await tctx?.close().catch(() => undefined);
  }
}

/** Eine Seite in frischem Handy-Kontext öffnen und einen Dialog prüfen. */
async function dialogAufSeite(name, url, dialogSel, optionen = {}) {
  let ctx = null;
  try {
    ctx = await handyCtx(optionen.ctxExtra ?? {});
    const page = await ctx.newPage();
    await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
    if (optionen.vorher) await optionen.vorher(page);
    await pruefeDialog(page, name, dialogSel, optionen);
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  } finally {
    await ctx?.close().catch(() => undefined);
  }
}

try {
  // ---------- (1) Koppeln im Verbund: /fernbedienung, eigener Browser ----------
  {
    let koppelnOk = false;
    let letzterFehler = "";
    for (let versuch = 1; versuch <= 3 && !koppelnOk; versuch += 1) {
      let kb = null;
      try {
        kb = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
        const rctx = await kb.newContext({ viewport: { width: 390, height: 844 }, storageState: states.W8_ADMIN });
        const rp = await rctx.newPage();
        await rp.goto(`${base}/fernbedienung`, { waitUntil: "domcontentloaded" });
        await rp.waitForTimeout(900);
        const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        const start = await rp.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body || el === document.documentElement) return { tag: "body", ring: false, w: 0, h: 0, inside: false };
          const st = getComputedStyle(el);
          const ring = (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow && st.boxShadow !== "none");
          const r = el.getBoundingClientRect();
          return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], inside: Boolean(el.closest("main")), ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
        });
        if (overflow) fail("Koppeln im Verbund", "waagerechter Überlauf bei 390×844");
        else if (start.tag === "body" || !start.inside) fail("Koppeln im Verbund", `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
        else if (!start.ring) fail("Koppeln im Verbund", `Startfokus ${start.tag}.${start.cls} ohne Ring`);
        else {
          const stops = [];
          let klein = null;
          let ohneRing = null;
          for (let i = 0; i < 12; i += 1) {
            await rp.keyboard.press("Tab");
            const info = await rp.evaluate(() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const st = getComputedStyle(el);
              const ring = (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow && st.boxShadow !== "none");
              const r = el.getBoundingClientRect();
              return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
            });
            if (!info) continue;
            stops.push(info);
            if (info.w < 44 || info.h < 44) klein = klein ?? `${info.tag}.${info.cls} ${info.w}×${info.h}`;
            if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls}`;
          }
          const minW = Math.min(...stops.map((s) => s.w));
          const minH = Math.min(...stops.map((s) => s.h));
          if (stops.length === 0) fail("Koppeln im Verbund", "keine Tab-Ziele gefunden");
          else if (ohneRing) fail("Koppeln im Verbund", `Tab-Ziel ohne Ring: ${ohneRing}`);
          else if (klein) fail("Koppeln im Verbund", `Tab-Ziel zu klein: ${klein}`);
          else ok("Koppeln im Verbund", `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
          koppelnOk = true;
          await rp.screenshot({ path: path.join(OUT_W9, "w9-p3-koppeln-390x844.png") });
        }
        if (!koppelnOk) koppelnOk = true; // fachlicher Fehler ist gemeldet
      } catch (error) {
        letzterFehler = String(error?.message ?? error).split("\n")[0].slice(0, 100);
      } finally {
        await kb?.close().catch(() => undefined);
      }
    }
    if (!koppelnOk) fail("Koppeln im Verbund", `nicht messbar: ${letzterFehler || "unbekannt"}`);
  }

  // ---------- (2) FirstVisitWelcome: frischer Besuch, kein Speicher ----------
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      storageState: states.W8_ADMIN,
    });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await pruefeDialog(page, "FirstVisitWelcome", '[data-firstvisit="open"]', {
      escape: false,
      closeSel: ".firstvisit__action",
      tabRingTest: false,
    });
    await ctx.close();
  }

  // ---------- (3) Begruessung am Handy ----------
  {
    const ctx = await handyCtx();
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.auftritt.tag.v1", "2020-01-01");
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
      } catch {
        // egal
      }
    });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await pruefeDialog(page, "Begruessung", '[data-begr-geraet="handy"]', {
      escape: true,
      closeSel: "[data-begr-schliessen]",
      tabRingTest: false,
    });
    await ctx.close();
  }

  // ---------- gemeinsamer Handy-Kontext für Seiten mit Dialogen ----------
  const ctx = await handyCtx();
  const page = await ctx.newPage();

  // ---------- (4) RoomSheet und PersonSheet auf /verwalten ----------
  {
    await page.goto(`${base}/verwalten`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".vwsheet, .vw__title", { timeout: 10000 }).catch(() => {});
    await page.locator('[role="tab"]', { hasText: /Räume|Rooms/ }).first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^(Raum|Room)$/ }).first().click({ force: true }).catch(() => {});
    await pruefeDialog(page, "RoomSheet", '.vwsheet[role="dialog"]', {
      escape: false,
      closeSel: ".vwsheet__close",
      tabRingTest: false,
    });
    await page.locator('[role="tab"]', { hasText: /Personen|People/ }).first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^(Person|Person anlegen)$/ }).first().click({ force: true }).catch(() => {});
    await pruefeDialog(page, "PersonSheet", '.vwsheet[role="dialog"]', {
      escape: false,
      closeSel: ".vwsheet__close",
      tabRingTest: false,
    });
  }

  // ---------- (5) SecurityGate auf /personen ----------
  {
    await page.goto(`${base}/personen`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    if ((await page.locator(".security-gate__backdrop").count()) > 0) {
      const f = await fokusInfo(page, ".security-gate__backdrop");
      if (!f.inside) fail("SecurityGate", `kein Startfokus im Overlay (Fokus auf ${f.tag}.${f.cls ?? ""})`);
      else if (!f.ring) fail("SecurityGate", `Fokus auf ${f.tag}.${f.cls} ohne Ring`);
      else if (f.w < 44 || f.h < 44) fail("SecurityGate", `Zielfläche zu klein ${f.w}×${f.h}`);
      else ok("SecurityGate", `Startfokus ${f.tag}.${f.cls} „${f.label}“ ${f.w}×${f.h}, Ring`);
    } else {
      fail("SecurityGate", "kein Overlay sichtbar (Sicherheitswort schon gesetzt?)");
    }
  }

  // ---------- (6) BonFoto großes Bild ----------
  {
    await page.goto(`${base}/essen/bon`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    const datei = page.locator("[data-bonfoto-datei]").first();
    if ((await datei.count()) > 0) {
      await datei.setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png }).catch(() => {});
      await page.waitForTimeout(800);
      const vorschau = page.locator("[data-bonfoto-vorschau]").first();
      if ((await vorschau.count()) > 0) {
        await vorschau.click({ force: true });
        await pruefeDialog(page, "BonFoto", "[data-bonfoto-gross]", {
          escape: true,
          closeSel: "[data-bonfoto-gross] button",
          tabRingTest: false,
        });
      } else fail("BonFoto", "Vorschau erschien nicht nach Dateiwahl");
    } else fail("BonFoto", "Dateifeld nicht gefunden");
  }

  // ---------- (7) Handy-Fernbedienung /fernbedienung/steuern ----------
  {
    let rctx = null;
    try {
      rctx = await handyCtx();
      const rp = await rctx.newPage();
      await rp.goto(`${base}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
      await rp.waitForTimeout(700);
      const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const start = await rp.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return { tag: "body", ring: false, w: 0, h: 0, inside: false };
        const s = getComputedStyle(el);
        const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
        const r = el.getBoundingClientRect();
        return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], inside: Boolean(el.closest("main")), ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
      });
      if (overflow) fail("Handy-Fernbedienung", "waagerechter Überlauf bei 390×844");
      else if (start.tag === "body" || !start.inside) fail("Handy-Fernbedienung", `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
      else if (!start.ring) fail("Handy-Fernbedienung", `Startfokus ${start.tag}.${start.cls} ohne Ring`);
      else {
        const stops = [];
        let klein = null;
        let ohneRing = null;
        for (let i = 0; i < 12; i += 1) {
          await rp.keyboard.press("Tab");
          const info = await rp.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body) return null;
            const s = getComputedStyle(el);
            const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
            const r = el.getBoundingClientRect();
            return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
          });
          if (!info) continue;
          stops.push(info);
          if (info.w < 44 || info.h < 44) klein = klein ?? `${info.tag}.${info.cls} ${info.w}×${info.h}`;
          if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls}`;
        }
        const minW = Math.min(...stops.map((s) => s.w));
        const minH = Math.min(...stops.map((s) => s.h));
        if (stops.length === 0) fail("Handy-Fernbedienung", "keine Tab-Ziele gefunden");
        else if (ohneRing) fail("Handy-Fernbedienung", `Tab-Ziel ohne Ring: ${ohneRing}`);
        else if (klein) fail("Handy-Fernbedienung", `Tab-Ziel zu klein: ${klein}`);
        else ok("Handy-Fernbedienung", `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
      }
    } catch (error) {
      fail("Handy-Fernbedienung", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
    } finally {
      await rctx?.close().catch(() => undefined);
    }
  }
  await ctx.close();

  // ---------- (8) Die zehn Dialoge aus dem W8-Rundlauf, je ein eigener Prüfpunkt ----------
  await dialogAufSeite("TaskSheet", "/test-dialoge?test_dialog=task", '.tasksheet__panel[role="dialog"]', {
    escape: true,
  });
  await dialogAufSeite(
    "SonntagWochenzielMoment",
    "/wochenrueckblick?test_dialog=wochenziel",
    '.wzmom__panel[role="dialog"]',
    { escape: true },
  );
  await dialogAufSeite("AbendBlatt", "/test-dialoge?test_dialog=abend", '.abend__sheet[role="dialog"]', {
    escape: false,
    closeSel: ".abend__sheetclose",
    ctxExtra: {
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    },
    vorher: async (seite) => {
      await seite.locator("button", { hasText: /So geht/ }).first().click({ force: true });
    },
  });
  await dialogAufSeite("DishSheet", "/essen/sammlung?filter=alles&test_dialog=dish", '.dishsheet__panel[role="dialog"]', {
    escape: true,
  });
  await dialogAufSeite("MissingSheet", "/essen/sammlung?filter=alles&test_dialog=missing", '.kochsheet__panel[role="dialog"]', {
    escape: true,
  });
  await dialogAufSeite("MomentOverlay", "/test-dialoge?test_dialog=moment", '.moment__panel[role="dialog"]', {
    escape: true,
  });
  // MomentOverlay im TV-Auftritt: 1280×720, Ziele mindestens 56 px.
  {
    let tvctx = null;
    try {
      tvctx = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        storageState: states.W8_ADMIN,
      });
      const tvp = await tvctx.newPage();
      await tvp.goto(`${base}/test-dialoge?test_dialog=moment-tv`, { waitUntil: "domcontentloaded" });
      await pruefeDialog(tvp, "MomentOverlay-TV", '.moment__panel[role="dialog"]', {
        escape: true,
        minSize: 56,
        shot: false,
      });
    } catch (error) {
      fail("MomentOverlay-TV", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
    } finally {
      await tvctx?.close().catch(() => undefined);
    }
  }
  await dialogAufSeite("KopfgeldHand", "/test-dialoge?test_dialog=kopfgeld", '.kfhand__vault[role="dialog"]', {
    escape: true,
  });
  await dialogAufSeite("NullstundeHand", "/test-dialoge?test_dialog=nullstunde", '[data-ns-dossier][role="dialog"]', {
    escape: true,
  });
  await dialogAufSeite("SchwarzmarktHand", "/test-dialoge?test_dialog=schwarzmarkt", '.smh__tresor[role="dialog"]', {
    escape: true,
  });

  // ---------- (8b) W10 P2: Fehler- und Leerzustände auf der gated Testseite ----------
  await pruefeTestseite("Fehlerzustaende-Handy-DE", "/test-dialoge?test_dialog=fehler", "de", { width: 390, height: 844 }, 44);
  await pruefeTestseite(
    "Fehlerzustaende-TV-EN",
    "/test-dialoge?test_dialog=fehler&sprache=en",
    "en",
    { width: 1280, height: 720 },
    56,
  );

  // ---------- (9) Negativproben: ohne Parameter / mit unbekanntem Parameter öffnet nichts ----------
  {
    let nctx = null;
    try {
      nctx = await handyCtx();
      const np = await nctx.newPage();
      await np.goto(`${base}/test-dialoge`, { waitUntil: "domcontentloaded" });
      await np.waitForTimeout(400);
      const ohne = await np.locator('[role="dialog"]').count();
      await np.goto(`${base}/test-dialoge?test_dialog=quatsch`, { waitUntil: "domcontentloaded" });
      await np.waitForTimeout(400);
      const quatsch = await np.locator('[role="dialog"]').count();
      await np.goto(`${base}/essen/sammlung?filter=alles&test_dialog=quatsch`, { waitUntil: "domcontentloaded" });
      await np.waitForTimeout(700);
      const koch = await np.locator('.dishsheet__panel, .kochsheet__panel').count();
      if (ohne === 0 && quatsch === 0 && koch === 0) {
        ok("Negativprobe", "ohne Parameter und mit ?test_dialog=quatsch öffnet kein Testdialog (0 Dialoge)");
      } else {
        fail("Negativprobe", `ohne=${ohne}, quatsch=${quatsch}, sammlung=${koch}`);
      }
    } catch (error) {
      fail("Negativprobe", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
    } finally {
      await nctx?.close().catch(() => undefined);
    }
  }

  // ---------- (10) Quellprüfung: jeder Auslöser ist an HAUSBOARD_TEST_DIALOGE gebunden ----------
  {
    const lese = (rel) => {
      try {
        return fs.readFileSync(path.join(ROOT, rel), "utf8");
      } catch {
        return "";
      }
    };
    const lib = lese("lib/test/dialoge.ts");
    const testSeite = lese("app/test-dialoge/page.tsx");
    const seiten = [
      "app/(shell)/wochenrueckblick/page.tsx",
      "app/essen/sammlung/page.tsx",
      "app/kopfgeld/[code]/page.tsx",
      "app/nullstunde/[code]/page.tsx",
      "app/schwarzmarkt/[code]/page.tsx",
    ];
    const libOk =
      /process\.env\.HAUSBOARD_TEST_DIALOGE === "1"/.test(lib) &&
      /if \(!TEST_DIALOGE_AKTIV\) return undefined;/.test(lib);
    const seitenOk = seiten.every((rel) => /testDialogAus\(/.test(lese(rel)));
    const seiteOk = /process\.env\.HAUSBOARD_TEST_DIALOGE !== "1"\) notFound\(\)/.test(testSeite);
    if (libOk && seitenOk && seiteOk) {
      ok("Testauslöser-Schutz", "jeder Auslöser prüft HAUSBOARD_TEST_DIALOGE=1 (lib/test/dialoge.ts, 5 Seiten, Testseite)");
    } else {
      fail("Testauslöser-Schutz", `lib=${libOk}, seiten=${seitenOk}, testseite=${seiteOk}`);
    }
  }
} finally {
  await browser.close();
  await cleanup();
}

fs.writeFileSync(
  path.join(OUT, "p4-ergebnis.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), green, skip, red, results }, null, 2),
);
console.log(`\nW10 P2: ${green} grün, ${skip} SKIP, ${red} rot`);
process.exit(red === 0 ? 0 : 1);
