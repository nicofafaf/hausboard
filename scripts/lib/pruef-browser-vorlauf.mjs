/**
 * W18 P2: Vorlauf für gemeinsamen Browser und Kostenmessung im Gesamtlauf.
 *
 * Wird von scripts/check-wellens.mjs über NODE_OPTIONS=--import=... an die
 * Prüfskripte gereicht. Nur Skripte, die Playwright nutzen, werden angefasst.
 *
 *  - HAUSBOARD_BROWSER_WS gesetzt: chromium.launch verbindet sich mit dem
 *    einen gemeinsamen Browser des Laufs (chromium.connect) statt jedes Mal
 *    einen eigenen Chromium zu starten. browser.close() trennt nur diese
 *    Verbindung; der gemeinsame Browser läuft weiter.
 *  - HAUSBOARD_SCHNELL_SHOT !== "0": page.screenshot({ path }) nutzt den
 *    schnelleren PNG-Weg über Page.captureScreenshot(optimizeForSpeed:true)
 *    mit demselben Ausschnitt (Viewport, Gerätefaktor). Die Pixel sind gleich;
 *    die Datei ist nur schwächer komprimiert. Store-Bilder (w7-p1-generate)
 *    und Aufnahmen mit weiteren Optionen bleiben beim normalen Playwright-Weg.
 *  - HAUSBOARD_KOSTEN_LOG: je Prozess eine JSON-Zeile mit Browser-, Kontext-
 *    und Screenshotzeiten. check-wellens.mjs fasst sie im Bericht zusammen.
 */
import fs from "node:fs";
import path from "node:path";

const ws = process.env.HAUSBOARD_BROWSER_WS || "";
const kostenLog = process.env.HAUSBOARD_KOSTEN_LOG || "";
const schnellShot = process.env.HAUSBOARD_SCHNELL_SHOT !== "0";

let basisName = "";
let brauchtPlaywright = false;
try {
  const eintrag = process.argv[1] ? path.resolve(process.argv[1]) : "";
  basisName = eintrag ? path.basename(eintrag) : "";
  const text = eintrag ? fs.readFileSync(eintrag, "utf8") : "";
  brauchtPlaywright = /from\s+["']playwright["']|import\(\s*["']playwright["']\s*\)|chromium\.launch/.test(text);
} catch {
  // Kein lesbares Skript (z. B. Vitest-Worker): nichts zu tun.
}

if (brauchtPlaywright) {
  const { chromium } = await import("playwright");
  const metrik = {
    script: basisName || "?",
    modus: "",
    browserMs: 0,
    browserAufrufe: 0,
    kontextMs: 0,
    kontexte: 0,
    seiten: 0,
    screenshotMs: 0,
    screenshots: 0,
    kopien: 0,
  };
  const cdpJeSeite = new WeakMap();
  const darfSchnellShot = schnellShot && basisName !== "w7-p1-generate.mjs";

  function schmueckeSeite(page) {
    const original = page.screenshot.bind(page);
    page.screenshot = async (opts = {}) => {
      const t0 = performance.now();
      try {
        const nurPfad =
          opts &&
          typeof opts === "object" &&
          typeof opts.path === "string" &&
          Object.keys(opts).every((k) => k === "path" || k === "scale") &&
          (opts.scale === undefined || opts.scale === "css" || opts.scale === "device");
        const cssScale = opts?.scale === "css";
        if (darfSchnellShot && nurPfad) {
          try {
            let cdp = cdpJeSeite.get(page);
            if (!cdp) {
              cdp = await page.context().newCDPSession(page);
              cdpJeSeite.set(page, cdp);
            }
            const inf = await page.evaluate(() => {
              const text = (document.body?.innerText || "").replace(/\s+/g, " ").trim();
              let hash = 0;
              for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
              return {
                x: window.scrollX,
                y: window.scrollY,
                w: window.innerWidth,
                h: window.innerHeight,
                dpr: window.devicePixelRatio || 1,
                textHash: `${text.length}:${hash}`,
                dialoge: document.querySelectorAll('[role="dialog"],[data-update-hinweis],[data-firstvisit]').length,
                href: location.href,
              };
            });
            if (inf.w > 0 && inf.h > 0) {
              // W20 P4: Gemeinsamer Blickpunkt (URL, Viewport, sichtbarer Text, Dialoge)
              // wird als Kopie wiederverwendet statt erneut aufgenommen.
              const cacheOrdner = process.env.HAUSBOARD_BILD_CACHE || "";
              const schluessel = `${inf.href}|${inf.w}x${inf.h}@${inf.dpr}|${inf.x},${inf.y}|${inf.dialoge}|${inf.textHash}|${cssScale ? "css" : "dev"}`;
              let cacheDatei = "";
              if (cacheOrdner) {
                let h = 2166136261;
                for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619) >>> 0;
                cacheDatei = path.join(cacheOrdner, `${h.toString(16)}.png`);
                if (fs.existsSync(cacheDatei)) {
                  const puffer = fs.readFileSync(cacheDatei);
                  fs.mkdirSync(path.dirname(opts.path), { recursive: true });
                  fs.writeFileSync(opts.path, puffer);
                  metrik.kopien += 1;
                  return puffer;
                }
              }
              const antwort = await cdp.send("Page.captureScreenshot", {
                format: "png",
                optimizeForSpeed: true,
                captureBeyondViewport: false,
                clip: { x: inf.x, y: inf.y, width: inf.w, height: inf.h, scale: cssScale ? 1 : inf.dpr },
              });
              const puffer = Buffer.from(antwort.data, "base64");
              fs.mkdirSync(path.dirname(opts.path), { recursive: true });
              fs.writeFileSync(opts.path, puffer);
              if (cacheDatei) {
                try {
                  fs.mkdirSync(path.dirname(cacheDatei), { recursive: true });
                  fs.writeFileSync(cacheDatei, puffer);
                } catch {}
              }
              return puffer;
            }
          } catch {
            // Fällt unten auf den normalen Playwright-Weg zurück.
          }
        }
        return await original(opts);
      } finally {
        metrik.screenshotMs += performance.now() - t0;
        metrik.screenshots += 1;
      }
    };
    return page;
  }

  function schmueckeKontext(ctx) {
    const originalNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...args) => {
      const page = await originalNewPage(...args);
      metrik.seiten += 1;
      return schmueckeSeite(page);
    };
    return ctx;
  }

  function schmueckeBrowser(browser) {
    const originalNewContext = browser.newContext.bind(browser);
    browser.newContext = async (...args) => {
      const t0 = performance.now();
      try {
        const ctx = await originalNewContext(...args);
        metrik.kontextMs += performance.now() - t0;
        metrik.kontexte += 1;
        return schmueckeKontext(ctx);
      } catch (error) {
        metrik.kontextMs += performance.now() - t0;
        throw error;
      }
    };
    const originalNewPage = browser.newPage.bind(browser);
    browser.newPage = async (...args) => {
      const t0 = performance.now();
      try {
        const page = await originalNewPage(...args);
        metrik.kontextMs += performance.now() - t0;
        metrik.kontexte += 1;
        metrik.seiten += 1;
        return schmueckeSeite(page);
      } catch (error) {
        metrik.kontextMs += performance.now() - t0;
        throw error;
      }
    };
    return browser;
  }

  const originalLaunch = chromium.launch.bind(chromium);
  chromium.launch = async (...args) => {
    const t0 = performance.now();
    let browser;
    if (ws) {
      browser = await chromium.connect(ws);
      metrik.modus = "geteilt";
    } else {
      browser = await originalLaunch(...args);
      metrik.modus = "eigen";
    }
    metrik.browserMs += performance.now() - t0;
    metrik.browserAufrufe += 1;
    return schmueckeBrowser(browser);
  };

  if (kostenLog) {
    process.on("exit", () => {
      try {
        fs.appendFileSync(kostenLog, `${JSON.stringify(metrik)}\n`);
      } catch {
        // Kostenmessung darf keinen Lauf stören.
      }
    });
  }
}
