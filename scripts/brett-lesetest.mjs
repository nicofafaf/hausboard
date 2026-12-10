#!/usr/bin/env node
/**
 * 3-Sekunden-Lesetest am echten Brett (TV, 1280×720).
 *
 * Misst den Primärtext der Gabelung (Name, beide Ziele, beide Routen, beide
 * Kosten), die Schriftgrößen und den Kontrast. Modell: 4 Wörter je Sekunde
 * (240 Wörter/Minute) für kurze Etiketten. Zusätzlich prüft das Skript, dass
 * die rechte TV-Seitenleiste bei 720p nicht scrollt.
 *
 *   node scripts/brett-lesetest.mjs [BASE_URL]
 *
 * BASE_URL ist standardmäßig http://127.0.0.1:3004. Das Skript schreibt die
 * Screenshots nach docs/screenshots/ und den Bericht auf stdout.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const BASE = (process.argv[2] ?? process.env.BASE_URL ?? "http://127.0.0.1:3004").replace(/\/$/, "");
const OUT = "docs/screenshots";
const WOERTER_PRO_SEKUNDE = 4;

/** Relative Helligkeit nach WCAG. */
function leuchtkraft([r, g, b]) {
  const kanal = (wert) => {
    const c = wert / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
}

function kontrast(vorn, hinten) {
  const a = leuchtkraft(vorn);
  const b = leuchtkraft(hinten);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function farbe(text) {
  const treffer = text.match(/rgba?\(([^)]+)\)/);
  if (!treffer) return [0, 0, 0];
  return treffer[1]
    .split(/[ ,/]+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((wert) => Number.parseFloat(wert));
}

const GABELUNGEN = [
  { key: "neckarsteg", aktion: "gabelung-neckarsteg" },
  { key: "wartberg", aktion: "gabelung-wartberg" },
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const bericht = [];
let fehler = 0;

for (const { key, aktion } of GABELUNGEN) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${BASE}/dev/familieparty?neu=1&only=tv&a=${aktion}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector(".fp-junction", { timeout: 15_000 });
  await page.waitForTimeout(1_200);
  // R3F misst die Bühne erst nach einem Resize zuverlässig.
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(1_500);

  const messung = await page.evaluate(() => {
    const panel = document.querySelector(".fp-junction");
    if (!panel) throw new Error("Keine Gabelung sichtbar.");
    const titel = panel.querySelector("h2")?.textContent?.trim() ?? "";
    const knoepfe = [...panel.querySelectorAll(".fp-junction__target")];
    const primaer = [titel];
    const zeilen = knoepfe.map((knopf) => {
      const label = knopf.querySelector(".fp-junction__label");
      const metas = [...knopf.querySelectorAll(".fp-junction__meta")];
      const labelStil = getComputedStyle(label);
      const metaStil = metas[0] ? getComputedStyle(metas[0]) : labelStil;
      const knopfStil = getComputedStyle(knopf);
      primaer.push(label.textContent.trim(), metas[0]?.textContent.trim() ?? "");
      return {
        text: knopf.textContent.replace(/\s+/g, " ").trim(),
        labelPx: Number.parseFloat(labelStil.fontSize),
        metaPx: Number.parseFloat(metaStil.fontSize),
        labelFarbe: labelStil.color,
        metaFarbe: metaStil.color,
        hintergrund: knopfStil.backgroundColor,
        hoehe: knopf.getBoundingClientRect().height,
      };
    });
    const side = document.querySelector(".fp-tv__side");
    return {
      titel,
      primaer: primaer.join(" "),
      zeilen,
      seite: side
        ? {
            scrollHeight: side.scrollHeight,
            clientHeight: side.clientHeight,
            scrollbar: side.scrollHeight > side.clientHeight + 1,
          }
        : null,
    };
  });

  const woerter = messung.primaer.split(/\s+/).filter(Boolean).length;
  const sekunden = woerter / WOERTER_PRO_SEKUNDE;
  const kleinsteSchrift = Math.min(...messung.zeilen.flatMap((zeile) => [zeile.labelPx, zeile.metaPx]));
  const kleinsterKontrast = Math.min(
    ...messung.zeilen.flatMap((zeile) => [
      kontrast(farbe(zeile.labelFarbe), farbe(zeile.hintergrund) || [255, 255, 255]),
      kontrast(farbe(zeile.metaFarbe), farbe(zeile.hintergrund) || [255, 255, 255]),
    ]),
  );
  const kleinsteHoehe = Math.min(...messung.zeilen.map((zeile) => zeile.hoehe));

  const befunde = [];
  if (woerter > 12 || sekunden > 3) befunde.push(`Primärtext braucht ${sekunden.toFixed(2)}s`);
  if (kleinsteSchrift < 20) befunde.push(`Schrift ${kleinsteSchrift}px < 20px`);
  if (kleinsterKontrast < 4.5) befunde.push(`Kontrast ${kleinsterKontrast.toFixed(2)} < 4.5`);
  if (kleinsteHoehe < 44) befunde.push(`Ziel ${kleinsteHoehe.toFixed(1)}px < 44px`);
  if (messung.seite?.scrollbar) befunde.push("TV-Seitenleiste scrollt bei 720p");
  fehler += befunde.length;

  const datei = `${OUT}/familieparty-gabelung-${key}-1280.png`;
  await page.screenshot({ path: datei });
  bericht.push({
    gabelung: key,
    titel: messung.titel,
    primaertext: messung.primaer,
    woerter,
    sekunden: Number(sekunden.toFixed(2)),
    kleinsteSchrift,
    kleinsterKontrast: Number(kleinsterKontrast.toFixed(2)),
    kleinsteZielhoehe: Number(kleinsteHoehe.toFixed(1)),
    seitenleisteScrollt: messung.seite?.scrollbar ?? null,
    screenshot: datei,
    befunde,
  });
  await page.close();
}

await writeFile(`${OUT}/familieparty-lesetest.json`, JSON.stringify(bericht, null, 2));
await browser.close();
console.log(JSON.stringify(bericht, null, 2));
process.exit(fehler === 0 ? 0 : 1);
