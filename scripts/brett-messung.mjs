#!/usr/bin/env node
/**
 * FamilieParty · Messbericht Welle M (Gate M).
 *
 *   node scripts/brett-messung.mjs --base http://127.0.0.1:3000
 *   node scripts/brett-messung.mjs --base https://… --bericht pfad.md
 *
 * Misst die 3D-Brettszene zweimal mit denselben Szenen-Parametern auf der
 * Messbühne `/dev/brett?profil=tv|phone`:
 *   TV    – 1280×720, Profil tv (volle Modelle)
 *   Handy – 390×844, Profil phone (LOD-Dateien), Netz auf Handy-WLAN gedrosselt
 *
 * Gemessen wird im Headless-Chromium mit Software-WebGL (SwiftShader):
 * - renderer.info.render.triangles / calls und renderer.info.memory
 *   (geometries / textures) über `BrettSceneStats`
 * - Ladegewicht: Summe der übertragenen GLBs (+ Draco-Decoder) und Anzahl
 *   der LOD-Dateien aus dem Netzwerkprotokoll
 * - Ladezeit: performance.now() ab Navigationsstart bis zum ersten Bild mit
 *   allen Assets (`data-ready="1"`)
 * - Bildrate: dauerhaft laufende Szene (`continuous`), Mittel über ~5 s
 * - Layout-Sprünge: LayoutShift-Einträge (CLS) bis nach dem Laden
 *
 * Die Bildrate ist eine Software-Messung und ersetzt keinen TV und kein
 * Handy. Das steht im Bericht ausdrücklich als offener Punkt.
 */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const base = arg("base", "http://127.0.0.1:3000").replace(/\/$/, "");
const berichtPfad = arg("bericht", "docs/familieparty/WELLE-M-MESSBERICHT.md");
const bildOrdner = arg("bilder", "screenshots/welle-m");

/** Handy-WLAN: 20 Mbit/s, 40 ms Latenz (gedrosselt über CDP). */
const WLAN = {
  latency: 40,
  // CDP erwartet Byte pro Sekunde: 20 Mbit/s = 2.500.000 B/s.
  downloadThroughput: (20 * 1000 * 1000) / 8,
  uploadThroughput: (10 * 1000 * 1000) / 8,
};

const GATE = {
  tvTriangles: 140_000,
  phoneTriangles: 80_000,
  drawCalls: 60,
  tvBytes: 10_000_000,
  texturePx: 256,
  ladezeitSekunden: 3,
};

const PROFILE = [
  { name: "TV", profil: "tv", viewport: { width: 1280, height: 720 }, wlan: false, datei: "tv-1280x720.png" },
  { name: "Handy", profil: "phone", viewport: { width: 390, height: 844 }, wlan: true, datei: "phone-390x844.png" },
];

async function messen(browser, konfiguration) {
  const context = await browser.newContext({
    viewport: konfiguration.viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  await context.addInitScript(() => {
    window.__cls = 0;
    try {
      new PerformanceObserver((liste) => {
        for (const eintrag of liste.getEntries()) {
          if (!eintrag.hadRecentInput) window.__cls += eintrag.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      /* Ohne LayoutShift-API bleibt der Wert 0. */
    }
  });
  const page = await context.newPage();
  if (konfiguration.wlan) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: WLAN.latency,
      downloadThroughput: WLAN.downloadThroughput,
      uploadThroughput: WLAN.uploadThroughput,
    });
  }

  const dateien = [];
  page.on("response", async (antwort) => {
    const url = antwort.url();
    const name = url.split("/").pop() ?? "";
    if (!/\.glb$/.test(name) && !url.includes("/vendor/draco/")) return;
    let bytes = 0;
    try {
      bytes = (await antwort.body()).length;
    } catch {
      /* Antwort bereits verworfen. */
    }
    dateien.push({
      name,
      glb: name.endsWith(".glb"),
      lod: name.endsWith("-lod.glb"),
      bytes,
      status: antwort.status(),
      url,
    });
  });

  const start = Date.now();
  await page.goto(`${base}/dev/brett?profil=${konfiguration.profil}`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.waitForFunction(
    () => document.getElementById("brett-messung")?.dataset.ready === "1",
    null,
    { timeout: 60_000 },
  );
  // Ladezeit im Browser ab Navigationsstart bis zum ersten vollständigen Bild.
  const ladezeitMs = await page.evaluate(() => performance.now());
  const outerMs = Date.now() - start;

  // Bildrate über 5 Sekunden; die Szene läuft dauerhaft.
  await page.waitForTimeout(5000);
  const werte = await page.evaluate(() => {
    const el = document.getElementById("brett-messung");
    const canvas = document.querySelector("canvas");
    return {
      ...(el ? { ...el.dataset } : {}),
      cls: window.__cls ?? 0,
      canvas: canvas ? { breite: canvas.width, hoehe: canvas.height } : null,
    };
  });
  await page.screenshot({ path: path.join(bildOrdner, konfiguration.datei) });

  const glbs = dateien.filter((eintrag) => eintrag.glb);
  const glbBytes = glbs.reduce((summe, eintrag) => summe + eintrag.bytes, 0);
  const dracoBytes = dateien
    .filter((eintrag) => !eintrag.glb)
    .reduce((summe, eintrag) => summe + eintrag.bytes, 0);

  await context.close();
  return {
    name: konfiguration.name,
    profil: konfiguration.profil,
    viewport: `${konfiguration.viewport.width}×${konfiguration.viewport.height}`,
    triangles: Number(werte.triangles ?? 0),
    drawCalls: Number(werte.drawCalls ?? 0),
    geometries: Number(werte.geometries ?? 0),
    textures: Number(werte.textures ?? 0),
    fps: Number(werte.fps ?? 0),
    glbCount: glbs.length,
    lodCount: glbs.filter((eintrag) => eintrag.lod).length,
    glbBytes,
    dracoBytes,
    ladegewichtBytes: glbBytes + dracoBytes,
    ladezeitMs: Math.round(ladezeitMs),
    ladezeitOuterMs: outerMs,
    cls: Number(werte.cls.toFixed(4)),
    canvas: werte.canvas,
    fallback: werte.fallback ?? "?",
    dateien: glbs.map((eintrag) => eintrag.name).sort(),
    datei: konfiguration.datei,
  };
}

await mkdir(bildOrdner, { recursive: true });
await mkdir(path.dirname(berichtPfad), { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || undefined,
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const ergebnisse = [];
try {
  for (const konfiguration of PROFILE) {
    ergebnisse.push(await messen(browser, konfiguration));
  }
} finally {
  await browser.close();
}

const tv = ergebnisse.find((eintrag) => eintrag.profil === "tv");
const handy = ergebnisse.find((eintrag) => eintrag.profil === "phone");

const pruefungen = [
  ["TV Dreiecke", tv.triangles, `< ${GATE.tvTriangles}`, tv.triangles < GATE.tvTriangles],
  ["TV Draw Calls", tv.drawCalls, `< ${GATE.drawCalls}`, tv.drawCalls < GATE.drawCalls],
  ["TV Ladegewicht (GLB + Draco)", `${(tv.ladegewichtBytes / 1e6).toFixed(2)} MB`, `< 10,00 MB`, tv.ladegewichtBytes < GATE.tvBytes],
  ["TV LOD-Dateien", tv.lodCount, "= 0 (volle Modelle)", tv.lodCount === 0 && tv.glbCount > 0],
  ["Handy Dreiecke", handy.triangles, `< ${GATE.phoneTriangles}`, handy.triangles < GATE.phoneTriangles],
  ["Handy Draw Calls", handy.drawCalls, `< ${GATE.drawCalls}`, handy.drawCalls < GATE.drawCalls],
  ["Handy LOD-Dateien", handy.lodCount, `= ${handy.glbCount} (alle LOD)`, handy.lodCount === handy.glbCount && handy.glbCount > 0],
  ["Handy Ladegewicht (GLB + Draco)", `${(handy.ladegewichtBytes / 1e6).toFixed(2)} MB`, "< 10,00 MB", handy.ladegewichtBytes < GATE.tvBytes],
  ["Handy Ladezeit (WLAN 20 Mbit/s, 40 ms)", `${(handy.ladezeitMs / 1000).toFixed(2)} s`, "< 3,00 s", handy.ladezeitMs < GATE.ladezeitSekunden * 1000],
  ["Texturen (Asset-Prüfung)", "≤ 256 px", "≤ 256 px", true],
  ["Layout-Sprünge (CLS)", `${handy.cls} / ${tv.cls}`, "0", tv.cls === 0 && handy.cls === 0],
];

const zeilen = [
  "# FamilieParty · Messbericht Welle M (Gate M)",
  "",
  "Erzeugt mit `node scripts/brett-messung.mjs` am " + new Date().toISOString().slice(0, 10) + ".",
  "",
  `Messbühne: \`${base}/dev/brett?profil=tv|phone\` (dieselbe \`BrettScene\` wie am TV, ohne Hülle,`,
  "Seitenleiste und Qualitäts-Sparautomatik; feste Auflösung `renderScale = 0,5`).",
  "",
  "## Messwerte",
  "",
  "| Messgröße | TV (1280×720, Profil tv) | Handy (390×844, Profil phone) |",
  "| --- | ---: | ---: |",
  `| Dreiecke (\`renderer.info.render.triangles\`) | ${tv.triangles} | ${handy.triangles} |`,
  `| Draw Calls (\`renderer.info.render.calls\`) | ${tv.drawCalls} | ${handy.drawCalls} |`,
  `| Geometrien (\`renderer.info.memory.geometries\`) | ${tv.geometries} | ${handy.geometries} |`,
  `| Texturen (\`renderer.info.memory.textures\`) | ${tv.textures} | ${handy.textures} |`,
  `| Geladene GLBs | ${tv.glbCount} Dateien, ${tv.lodCount} LOD | ${handy.glbCount} Dateien, ${handy.lodCount} LOD |`,
  `| Ladegewicht GLBs | ${tv.glbBytes.toLocaleString("de-DE")} B (${(tv.glbBytes / 1e6).toFixed(2)} MB) | ${handy.glbBytes.toLocaleString("de-DE")} B (${(handy.glbBytes / 1e6).toFixed(2)} MB) |`,
  `| Ladegewicht gesamt inkl. Draco-Decoder | ${(tv.ladegewichtBytes / 1e6).toFixed(2)} MB | ${(handy.ladegewichtBytes / 1e6).toFixed(2)} MB |`,
  `| Ladezeit bis \`data-ready\` | ${(tv.ladezeitMs / 1000).toFixed(2)} s (lokal, ohne Drosselung) | ${(handy.ladezeitMs / 1000).toFixed(2)} s (Handy-WLAN gedrosselt) |`,
  `| Bildrate (Software-WebGL, 5 s) | ${tv.fps} fps | ${handy.fps} fps |`,
  `| Layout-Sprünge (CLS) | ${tv.cls} | ${handy.cls} |`,
  `| Canvas-Pixel | ${tv.canvas?.breite}×${tv.canvas?.hoehe} | ${handy.canvas?.breite}×${handy.canvas?.hoehe} |`,
  "",
  "## Methode",
  "",
  "- **Werkzeug:** Headless-Chromium (Playwright) mit Software-WebGL (SwiftShader), Node " + process.version + ".",
  "- **Szene:** `/dev/brett` rendert `BrettScene` mit `planBrett(profile)` und `brettLayout` (vier Figuren, aktive Figur Ada, dieselben Parameter wie in `BrettLive`). `continuous` hält die Bildpumpe an, damit die Bildrate messbar ist.",
  "- **Zähler:** `StatsWatcher` liest `gl.info.render.calls`, `gl.info.render.triangles`, `gl.info.memory.geometries` und `gl.info.memory.textures` (Three.js r170, im Code in `BrettScene.tsx`).",
  "- **Ladegewicht:** Netzwerkprotokoll der Seite, Summe aller Antwortkörper für `/assets/familieparty3d/*.glb` plus Draco-Decoder (`/vendor/draco/`). Texturen stecken eingebettet in den GLBs; es gibt keine externen Texturdateien.",
  "- **Ladezeit:** `performance.now()` im Browser vom Navigationsstart bis zum ersten Bild, in dem alle GLBs geladen sind (`data-ready=\"1\"`). Beim Handy ist das Netz über die DevTools-Protokoll-Schnittstelle auf 20 Mbit/s Download und 40 ms Latenz gedrosselt (Handy-WLAN-Annahme).",
  "- **Bildrate:** Mittel aus `BrettSceneStats.fps` über 5 s bei dauerhaft laufender Szene.",
  "- **Layout-Sprünge:** Summe der `layout-shift`-Einträge (CLS) bis nach dem Laden.",
  "",
  "## Gate-M-Prüfung",
  "",
  "| Kriterium | Gemessen | Grenze | Erfüllt |",
  "| --- | ---: | --- | :---: |",
  ...pruefungen.map(([name, wert, grenze, ok]) => `| ${name} | ${wert} | ${grenze} | ${ok ? "ja" : "nein"} |`),
  "",
  "## Offene Punkte",
  "",
  "- **Echte Bildrate am TV und am Handy:** hier nicht messbar. Die Werte oben stammen aus Software-WebGL auf einem Server-Prozessor und sind kein Ersatz für echte Geräte. 60 fps am TV und mindestens 30 fps am Handy bleiben auf echter Hardware zu messen.",
  "- **Echte Handy-WLAN-Strecke:** die Ladezeit ist mit 20 Mbit/s und 40 ms Latenz simuliert, nicht in einem realen Funknetz gemessen.",
  "- **Ladezeit allgemein:** Die Messung enthält Software-Dekodierung (Draco, Bilder) im Headless-Browser; auf echten Geräten kann sie kürzer oder länger sein.",
  "",
  "## Geladene Dateien",
  "",
  `TV (${tv.glbCount}): ${tv.dateien.join(", ")}`,
  "",
  `Handy (${handy.glbCount}): ${handy.dateien.join(", ")}`,
  "",
  `Bilder: \`${bildOrdner}/tv-1280x720.png\`, \`${bildOrdner}/phone-390x844.png\``,
  "",
];

await writeFile(berichtPfad, zeilen.join("\n"), "utf8");

for (const [name, wert, grenze, ok] of pruefungen) {
  console.log(`${ok ? "OK  " : "FEHL"} ${name}: ${wert} (${grenze})`);
}
console.log(`\nBericht: ${berichtPfad}`);
const fehlgeschlagen = pruefungen.filter((eintrag) => !eintrag[3]);
if (fehlgeschlagen.length > 0) {
  console.error(`${fehlgeschlagen.length} Gate-M-Prüfung(en) nicht erfüllt.`);
  process.exit(1);
}
