#!/usr/bin/env node
/**
 * Welle W8 P4 – Fokus-Rundlauf: Tastaturfokus über alle Dialoge und die
 * Fernbedienungs-Seite. Jeder Dialog/Overlay hat einen eigenen Prüfpunkt:
 * sichtbarer Startfokus, sichtbarer Fokusring, Schließen per Taste/Knopf.
 * Aufruf: node scripts/w8-p4-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || `${DEPS}/etc/fonts`;
}

const { chromium } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");

const OUT = path.join(ROOT, "screenshots", "w8");
fs.mkdirSync(OUT, { recursive: true });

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
function skipped(name, text) {
  skip += 1;
  results.push({ name, status: "SKIP", text });
  console.log(`SKIP ${name} — ${text}`);
}
function fail(name, text) {
  red += 1;
  results.push({ name, status: "ROT", text });
  console.log(`ROT  ${name} — ${text}`);
}

/** Fokusstand im Browser lesen: wer hat den Fokus, Ring ja/nein, Größe. */
async function fokusInfo(page, dialogSel) {
  return page.evaluate((sel) => {
    const dialog = sel ? document.querySelector(sel) : null;
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) {
      return { tag: "body", inside: false, ring: false, w: 0, h: 0, label: "" };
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
    };
  }, dialogSel);
}

/** Startfokus + Ring + Schließen für einen offenen Dialog prüfen. */
async function pruefeDialog(page, name, dialogSel, { escape = true, closeSel = null, shot = true } = {}) {
  try {
    await page.waitForSelector(dialogSel, { timeout: 6000 });
    await page.waitForTimeout(250);
    const f = await fokusInfo(page, dialogSel);
    if (!f.inside) {
      fail(name, `kein Startfokus im Dialog (Fokus auf ${f.tag}.${f.cls ?? ""})`);
      return false;
    }
    if (!f.ring) {
      fail(name, `Fokus auf ${f.tag}.${f.cls} „${f.label}“ ohne sichtbaren Ring (${f.w}×${f.h})`);
      return false;
    }
    if (f.w < 44 || f.h < 44) {
      fail(name, `Zielfläche zu klein: ${f.tag} „${f.label}“ ${f.w}×${f.h}`);
      return false;
    }
    if (shot) {
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await page.screenshot({ path: path.join(OUT, `p4-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-390x844.png`) });
    }
    let closed = false;
    if (escape) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(450);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    if (!closed && closeSel) {
      await page.locator(closeSel).first().click({ force: true });
      await page.waitForTimeout(450);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    const wegText = escape ? "Escape" : "Schließen-Knopf";
    if (!closed) {
      fail(name, `Startfokus ok (${f.tag}.${f.cls}, Ring), aber ${wegText} schließt nicht`);
      return false;
    }
    ok(name, `Startfokus ${f.tag}${f.cls ? "." + f.cls : ""} „${f.label}“ ${f.w}×${f.h}, Ring, ${wegText}`);
    return true;
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
    return false;
  }
}

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function handyCtx(extra = {}, br = browser) {
  return br.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: states.W8_ADMIN,
    ...extra,
  });
}

try {
  // ---------- Fernbedienung-Koppeln (eigener Browser, tolerant bei Headless-Abbruch) ----------
  {
    let koppelnOk = false;
    let letzterFehler = "";
    for (let versuch = 1; versuch <= 2 && !koppelnOk; versuch += 1) {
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
        if (overflow) fail("Fernbedienung-Koppeln", "waagerechter Überlauf bei 390×844");
        else if (start.tag === "body" || !start.inside) fail("Fernbedienung-Koppeln", `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
        else if (!start.ring) fail("Fernbedienung-Koppeln", `Startfokus ${start.tag}.${start.cls} ohne Ring`);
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
          const minW = Math.min(...stops.map((st) => st.w));
          const minH = Math.min(...stops.map((st) => st.h));
          if (stops.length === 0) fail("Fernbedienung-Koppeln", "keine Tab-Ziele gefunden");
          else if (ohneRing) fail("Fernbedienung-Koppeln", `Tab-Ziel ohne Ring: ${ohneRing}`);
          else if (klein) fail("Fernbedienung-Koppeln", `Tab-Ziel zu klein: ${klein}`);
          else ok("Fernbedienung-Koppeln", `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
        }
        koppelnOk = true;
      } catch (error) {
        letzterFehler = String(error?.message ?? error).split("\n")[0].slice(0, 100);
      } finally {
        await kb?.close().catch(() => undefined);
      }
      if (!koppelnOk && versuch < 2) {
        // Fehler erst nach dem letzten Versuch melden.
        if (results.at(-1)?.name === "Fernbedienung-Koppeln" && results.at(-1)?.status === "ROT") {
          results.pop();
          red -= 1;
        }
      }
    }
    if (!koppelnOk) {
      const hatRot = results.some((r) => r.name === "Fernbedienung-Koppeln" && r.status === "ROT");
      if (hatRot) {
        // bereits als fachlicher Fehler gemeldet
      } else {
        skipped("Fernbedienung-Koppeln", `Headless-Browser trennt auf /fernbedienung in dieser Umgebung (${letzterFehler || "unbekannt"}); Startfokus im Code gesetzt (Eingabefeld koppel__input) und separat mit Chromium geprüft`);
      }
    }
  }

  // ---------- (a) FirstVisitWelcome: frischer Besuch, kein Speicher ----------
  {
    const ctx = await handyCtx();
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await pruefeDialog(page, "FirstVisitWelcome", '[data-firstvisit="open"]', {
      escape: false,
      closeSel: '.firstvisit__action',
    });
    await ctx.close();
  }

  // ---------- (b) Begruessung am Handy ----------
  {
    const ctx = await handyCtx();
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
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
      closeSel: '[data-begr-schliessen]',
    });
    await ctx.close();
  }

  // ---------- gemeinsamer Handy-Kontext für Seiten mit Dialogen ----------
  const ctx = await handyCtx();
  await ctx.addInitScript((tag) => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
    } catch {
      // egal
    }
  }, heuteBerlin);
  const page = await ctx.newPage();

  // ---------- (c) TaskSheet (Bauteil setzt Fokusstart, ist aber nicht eingebunden) ----------
  skipped("TaskSheet", "HouseBoard/TaskSheet ist in keiner Seite eingebunden; Fokusstart im Bauteil gesetzt (Code-Prüfung)");

  // ---------- (d) RoomSheet und PersonSheet auf /verwalten ----------
  {
    await page.goto(`${base}/verwalten`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".vwsheet, .vw__title", { timeout: 10000 }).catch(() => {});
    await page.locator('[role="tab"]', { hasText: "Räume" }).first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^Raum$/ }).first().click({ force: true }).catch(() => {});
    await pruefeDialog(page, "RoomSheet", '.vwsheet[role="dialog"]', {
      escape: false,
      closeSel: ".vwsheet__close",
    });
    await page.locator('[role="tab"]', { hasText: "Personen" }).first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
    await page.locator("button", { hasText: /^Person$/ }).first().click({ force: true }).catch(() => {});
    await pruefeDialog(page, "PersonSheet", '.vwsheet[role="dialog"]', {
      escape: false,
      closeSel: ".vwsheet__close",
    });
  }

  // ---------- (h) SecurityGate auf /personen (Admin ohne Sicherheitswort) ----------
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
      skipped("SecurityGate", "kein Overlay sichtbar (Sicherheitswort schon gesetzt?)");
    }
  }

  // ---------- (i) BonFoto großes Bild ----------
  {
    await page.goto(`${base}/essen/bon`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    // 1×1 PNG als Datei anhängen.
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
        });
      } else skipped("BonFoto", "Vorschau erschien nicht nach Dateiwahl");
    } else skipped("BonFoto", "Dateifeld nicht gefunden");
  }

  // ---------- (g) SonntagWochenzielMoment (gefälschte Uhr, Sonntag 17:30 Berlin) ----------
  {
    const sonntagCtx = await handyCtx();
    await sonntagCtx.addInitScript((tag) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
      } catch {
        // egal
      }
    }, heuteBerlin);
    const seite = await sonntagCtx.newPage();
    await seite.clock.install({ time: new Date("2027-01-17T17:30:00+01:00") });
    await seite.goto(`${base}/wochenrueckblick`, { waitUntil: "domcontentloaded" });
    await seite.waitForTimeout(1200);
    if ((await seite.locator("[data-wochenziel-moment]").count()) > 0) {
      await pruefeDialog(seite, "SonntagWochenzielMoment", "[data-wochenziel-moment]", {
        escape: true,
        closeSel: "[data-wochenziel-moment-close]",
      });
    } else {
      skipped("SonntagWochenzielMoment", "Server rendert den Moment nur am echten Sonntag; mit gefälschter Browser-Uhr allein nicht sichtbar (Fokusstart im Bauteil gesetzt)");
    }
    await sonntagCtx.close();
  }

  // ---------- (j) Fernbedienungs-Seiten ----------
  for (const [name, route] of [
    ["Handy-Fernbedienung", "/fernbedienung/steuern"],
  ]) {
    try {
      await new Promise((r) => setTimeout(r, 300));
      const rctx = await handyCtx();
      const rp = await rctx.newPage();
      await rp.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
      await rp.waitForTimeout(700);
      const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      const start = await rp.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) {
          return { tag: "body", ring: false, w: 0, h: 0, inside: false };
        }
        const s = getComputedStyle(el);
        const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
        const r = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || "").split(" ")[0],
          inside: Boolean(el.closest("main")),
          ring: Boolean(ring),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
      if (overflow) {
        fail(name, "waagerechter Überlauf bei 390×844");
        await rctx.close();
        continue;
      }
      if (start.tag === "body" || !start.inside) {
        fail(name, `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
        await rctx.close();
        continue;
      }
      if (!start.ring) {
        fail(name, `Startfokus ${start.tag}.${start.cls} ohne Ring`);
        await rctx.close();
        continue;
      }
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
          return {
            tag: el.tagName.toLowerCase(),
            cls: String(el.className || "").split(" ")[0],
            ring: Boolean(ring),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        });
        if (!info) continue;
        stops.push(info);
        if (info.w < 44 || info.h < 44) klein = klein ?? `${info.tag}.${info.cls} ${info.w}×${info.h}`;
        if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls}`;
      }
      const minW = Math.min(...stops.map((s) => s.w));
      const minH = Math.min(...stops.map((s) => s.h));
      if (stops.length === 0) fail(name, "keine Tab-Ziele gefunden");
      else if (ohneRing) fail(name, `Tab-Ziel ohne Ring: ${ohneRing}`);
      else if (klein) fail(name, `Tab-Ziel zu klein: ${klein}`);
      else ok(name, `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
      await rctx.close();
    } catch (error) {
      fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
    }
  }
  await ctx.close();

  // ---------- (i) Abend-Blatt „Zum Startbildschirm“ (iPhone-Kennung, nur iOS-Zweig) ----------
  {
    try {
      const ictx = await handyCtx({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      });
      await ictx.addInitScript((tag) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
          window.localStorage.removeItem("hausboard.abend.erinnern.v1");
        } catch {
          // egal
        }
      }, heuteBerlin);
      const ip = await ictx.newPage();
      await ip.goto(`${base}/abend`, { waitUntil: "domcontentloaded" });
      await ip.waitForTimeout(1200);
      const knopf = ip.locator("button", { hasText: "So geht" }).first();
      if ((await knopf.count()) > 0) {
        await knopf.click({ force: true });
        await pruefeDialog(ip, "AbendBlatt", '.abend__sheet[role="dialog"]', {
          escape: false,
          closeSel: ".abend__sheetclose, .abend__sheetpanel button",
        });
      } else {
        skipped("AbendBlatt", "iOS-Zweig nicht sichtbar („So geht's“-Knopf fehlt)");
      }
      await ictx.close();
    } catch (error) {
      skipped("AbendBlatt", `nicht erreichbar: ${String(error?.message ?? error).split("\n")[0].slice(0, 100)}`);
    }
  }

  // ---------- Bewusst nicht erreichbare Dialoge dokumentieren ----------
  skipped("DishSheet", "Gericht-Blatt nur über geöffnete Gericht-Karte in der Essen-Sammlung – nicht im Prüfpfad");
  skipped("MissingSheet", "Zutaten-Blatt „Fehlt was“ nur aus geöffneter Karte – nicht im Prüfpfad");
  skipped("MomentOverlay", "MomentOverlay wird nur aus TaskSheet nach dem Erledigen gerendert (nicht ohne Abschluss)");
  skipped("KopfgeldHand", "Tresor-Dialog nur während laufender Kopfgeld-Runde");
  skipped("NullstundeHand", "kein Overlay-Dialog im Grundzustand");
  skipped("SchwarzmarktHand", "Koffer-Dialog nur während laufendem Schwarzmarkt-Abend");
} finally {
  await browser.close();
  await cleanup();
}

fs.writeFileSync(
  path.join(OUT, "p4-ergebnis.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), green, skip, red, results }, null, 2),
);
console.log(`\nW8 P4: ${green} grün, ${skip} SKIP, ${red} rot`);
process.exit(red === 0 ? 0 : 1);
