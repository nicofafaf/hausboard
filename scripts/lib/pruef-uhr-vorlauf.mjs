/**
 * W17 P3: Vorlauf für den Gesamtlauf mit fester Playwright-Uhr.
 *
 * Wird nur über NODE_OPTIONS=--import=... geladen, wenn check-wellens mit
 * --uhr 12:00 bzw. --uhr 23:00 (Berlin) läuft. Ersetzt chromium.launch so,
 * dass jede Seite vor der ersten Navigation die Playwright-Uhr auf die
 * gewünschte Berliner Uhrzeit stellt und im Testmodus den Nachtmodus auf
 * „auto“ schaltet (statt auf Tag gepinnt). Ohne HAUSBOARD_PRUEF_UHR_ISO oder
 * in Prozessen, deren Skript kein Playwright lädt (z. B. Vitest), ist dieser
 * Vorlauf wirkungslos und kostet nur einen Datei-Blick.
 */
import fs from "node:fs";
import path from "node:path";

const iso = process.env.HAUSBOARD_PRUEF_UHR_ISO;
if (iso) {
  let brauchtVorlauf = false;
  try {
    const eintrag = process.argv[1] ? path.resolve(process.argv[1]) : "";
    const basisName = eintrag ? path.basename(eintrag) : "";
    const text = eintrag ? fs.readFileSync(eintrag, "utf8") : "";
    // Store-Bild-Generator pinnt seine Zeit selbst auf 12:00 (W14) und muss
    // für den reproduzierbaren Store-Vergleich unverändert bleiben.
    const pinntSelbst = basisName === "w7-p1-generate.mjs" || basisName === "w9-p4-check.mjs";
    brauchtVorlauf =
      !pinntSelbst &&
      /from\s+["']playwright["']|import\(\s*["']playwright["']\s*\)|chromium\.launch/.test(text);
  } catch {
    // Kein lesbares Skript (z. B. Vitest-Worker): kein Vorlauf nötig.
  }
  if (brauchtVorlauf) {
    const { chromium } = await import("playwright");
    const originalLaunch = chromium.launch.bind(chromium);
    chromium.launch = async (...args) => {
      const browser = await originalLaunch(...args);
      const originalNewContext = browser.newContext.bind(browser);
      browser.newContext = async (...ctxArgs) => {
        const ctx = await originalNewContext(...ctxArgs);
        await ctx.addInitScript(() => {
          try {
            window.localStorage.setItem("hausboard.test.nacht", "auto");
          } catch {
            // Ohne Speicher bleibt der serverseitig gepinnte Tag-Look.
          }
        });
        const originalNewPage = ctx.newPage.bind(ctx);
        ctx.newPage = async () => {
          const page = await originalNewPage();
          await page.clock.install({ time: new Date(iso) }).catch(() => undefined);
          return page;
        };
        return ctx;
      };
      const originalNewPage = browser.newPage.bind(browser);
      browser.newPage = async (...pageArgs) => {
        const ctx = await browser.newContext(pageArgs[0] ?? {});
        return ctx.newPage();
      };
      return browser;
    };
  }
}
