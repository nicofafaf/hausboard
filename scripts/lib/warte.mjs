/**
 * W14 P1: Gemeinsame Wartehelfer für die Browser-Prüfungen.
 *
 * Statt fester Wartezeiten warten die Prüfungen auf einen echten Zustand:
 * sichtbares Layout (CSS geladen), Element im Bild, klickbarer Mittelpunkt,
 * Fokus gesetzt. Das hält die Läufe auch bei hoher VM-Last stabil, ohne
 * Prüfaussagen abzuschwächen.
 */

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Pollt eine Bedingung im Browser, bis sie wahr ist. */
export async function warteBis(page, fn, arg = null, { timeout = 15000, interval = 100 } = {}) {
  const ende = Date.now() + timeout;
  for (;;) {
    const ok = await page.evaluate(fn, arg).catch(() => false);
    if (ok) return true;
    if (Date.now() >= ende) return false;
    await page.waitForTimeout(interval);
  }
}

/** Wartet, bis das Dokument geladen und die Schriften bereit sind. */
export async function warteAufGeladen(page, { timeout = 20000 } = {}) {
  await page.waitForLoadState("domcontentloaded", { timeout }).catch(() => undefined);
  await page
    .evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready.catch(() => undefined);
    })
    .catch(() => undefined);
}

/**
 * Wartet, bis ein Overlay/Dialog wirklich als Overlay layoutet ist
 * (position fixed/absolute, Größe > 1 px, innerhalb des Viewports).
 * Vorher kann das CSS noch fehlen: Elemente stehen dann im Textfluss mit
 * Höhe 0 oder außerhalb des Bildes.
 */
export async function warteAufOverlay(page, selector, { timeout = 20000, minW = 2, minH = 2 } = {}) {
  return warteBis(
    page,
    ({ sel, minW, minH }) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const cs = getComputedStyle(el);
      const pos = cs.position;
      if (pos !== "fixed" && pos !== "absolute" && pos !== "sticky") return false;
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.01) return false;
      const r = el.getBoundingClientRect();
      if (r.width < minW || r.height < minH) return false;
      if (r.right < 0 || r.left > window.innerWidth) return false;
      if (r.bottom < 0 || r.top > window.innerHeight + 4) return false;
      return true;
    },
    { sel: selector, minW, minH },
    { timeout },
  );
}

/** Wartet, bis ein Element eine Mindestgröße hat und im sichtbaren Bild liegt. */
export async function warteAufBoxImBild(page, selector, { timeout = 15000, minW = 2, minH = 2 } = {}) {
  return warteBis(
    page,
    ({ sel, minW, minH }) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.01) return false;
      const r = el.getBoundingClientRect();
      if (r.width < minW || r.height < minH) return false;
      // Vollständig im sichtbaren Bereich (kleine Toleranz für Rundung).
      if (r.top < -1 || r.left < -1 || r.bottom > window.innerHeight + 1 || r.right > window.innerWidth + 1) {
        return false;
      }
      // Mittelpunkt muss tatsächlich auf dem Element liegen (nicht verdeckt).
      const x = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2));
      const y = Math.min(window.innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const treffer = document.elementFromPoint(x, y);
      return Boolean(treffer && (treffer === el || el.contains(treffer) || treffer.contains(el)));
    },
    { sel: selector, minW, minH },
    { timeout },
  );
}

/**
 * Scrollt ein Element ins Bild und wartet, bis es sichtbar, im Viewport und
 * anklickbar ist. Danach normaler Klick; bei Fehlschlag neuer Versuch.
 */
export async function klickeSicher(page, selector, { timeout = 20000, minW = 2, minH = 2 } = {}) {
  const ende = Date.now() + timeout;
  let letzterFehler = "";
  while (Date.now() < ende) {
    const loc = page.locator(selector).first();
    try {
      if ((await loc.count()) === 0) {
        await page.waitForSelector(selector, { state: "attached", timeout: 2000 }).catch(() => undefined);
      }
      await loc.scrollIntoViewIfNeeded({ timeout: 2500 }).catch(() => undefined);
      // Auf echtes Layout warten (CSS geladen, Element im Bild, nicht verdeckt).
      const imBild = await warteAufBoxImBild(page, selector, { timeout: 3000, minW, minH });
      if (!imBild) {
        await sleep(150);
        continue;
      }
      // Kurz prüfen, dass die Box nicht mehr wandert (Einblendbewegung zu Ende).
      const box1 = await page.evaluate((sel) => {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null;
      }, selector);
      await sleep(120);
      const box2 = await page.evaluate((sel) => {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null;
      }, selector);
      if (!box1 || !box2 || box1.join(",") !== box2.join(",")) continue;
      try {
        await loc.click({ timeout: 7000 });
      } catch {
        // W15: Unter hoher Last kann Playwrights Actionability-Prüfung
        // (Bewegung/Abdeckung) hängen, obwohl das Element sichtbar im Bild
        // liegt. Dann löst ein echter DOM-Klick den Handler aus; die Prüfung
        // misst danach weiter den echten Zustand (z. B. Banner geschlossen).
        try {
          await page.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (el instanceof HTMLElement) el.click();
          }, selector);
        } catch (error) {
          // W17 P1c: Startet der Klick sofort eine Navigation, ist der
          // Ausführungskontext weg, bevor evaluate zurückkommt. Der Klick ist
          // dann trotzdem ausgelöst; nicht in eine Warteschleife laufen.
          if (/Execution context was destroyed|navigat/i.test(String(error?.message ?? error))) return true;
          throw error;
        }
      }
      return true;
    } catch (error) {
      letzterFehler = String(error?.message ?? error).split("\n")[0];
      await sleep(200);
    }
  }
  throw new Error(`Klick auf ${selector} nicht möglich: ${letzterFehler || "Zeitüberschreitung"}`);
}
