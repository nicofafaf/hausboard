import fs from "node:fs";
import path from "node:path";
import { getViewer } from "@/lib/auth";
import { isAdmin } from "@/lib/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const WERKE = [
  {
    datei: "start-v1.svg",
    titel: "Start",
    alt: "Haus bei Nacht mit warmem Licht und der Familie davor",
    beschreibung: "Das große Startbild: Haus, Garten, Familie und Tiefe im Licht von links oben.",
  },
  {
    datei: "heute-v1.svg",
    titel: "Heute",
    alt: "Haus bei Nacht mit drei Stockwerken, warmen Fenstern und Familie hinter den Scheiben",
    beschreibung: "Das Haus von außen mit drei Stockwerken, Familie hinter zwei Fenstern und Vorgarten.",
  },
  {
    datei: "essen-v1.svg",
    titel: "Essen",
    alt: "Gedeckter Tisch bei warmem Licht mit Tellern, Besteck, Kräutern und Krug",
    beschreibung: "Gedeckter Tisch mit Tellern, Besteck, Kräutern und Krug vor weichem Hintergrund.",
  },
  {
    datei: "haus-v1.svg",
    titel: "Haus",
    alt: "Schnitt durch das Haus mit warmen Räumen, Treppe und Messinglinien",
    beschreibung: "Schnitt durch das Haus: warme Räume, Treppe und ruhige technische Linien in Messing.",
  },
  {
    datei: "tv-v1.svg",
    titel: "TV",
    alt: "Wohnzimmer bei Nacht mit großem Bildschirm, Sofa und gedämpftem Licht",
    beschreibung: "Wohnzimmer bei Nacht: großer Bildschirm mit warmer Landschaft, Sofa, Lampe und Pflanze.",
  },
  {
    datei: "spiele-v1.svg",
    titel: "Spiele",
    alt: "Spielbrett in Perspektive mit Karten, Würfeln und Figuren bei warmem Licht",
    beschreibung: "Spielbrett in Perspektive mit Karten, Würfeln, Figuren und Talern.",
  },
];

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
}

function html(): string {
  const dir = path.join(process.cwd(), "public", "art", "keyart");
  const werke = WERKE.map((w) => {
    const file = path.join(dir, w.datei);
    let size = 0;
    try {
      size = fs.statSync(file).size;
    } catch {
      size = 0;
    }
    const url = `/art/keyart/${w.datei}`;
    return `<article class="werk" id="${w.datei.replace(".svg", "")}">
      <header class="werk__kopf">
        <h2>${w.titel}</h2>
        <p class="werk__meta"><code>${w.datei}</code><span>${kb(size)}</span></p>
      </header>
      <p class="werk__text">${w.beschreibung}</p>
      <figure class="werk__bild werk__bild--gross">
        <img src="${url}" width="1920" height="1080" alt="${w.alt}" loading="eager">
        <figcaption>1920 × 1080</figcaption>
      </figure>
      <figure class="werk__bild werk__bild--klein">
        <img src="${url}" width="960" height="540" alt="" loading="eager">
        <figcaption>960 × 540</figcaption>
      </figure>
    </article>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kunst · Welle 1 · HausBoard</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #0b0d10; color: #f2efe9; }
  body {
    font-family: "Inter Tight", Inter, "Helvetica Neue", "DejaVu Sans", Arial, sans-serif;
    line-height: 1.4;
    padding: 28px 32px 40px;
  }
  a { color: #c9a227; }
  .kopf { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 12px 24px; margin-bottom: 22px; }
  .kopf__kicker { margin: 0 0 4px; color: #c9a227; font-size: 14px; letter-spacing: 0.12em; text-transform: uppercase; }
  .kopf h1 { margin: 0; font-size: clamp(28px, 3vw, 44px); line-height: 1.05; font-weight: 650; }
  .kopf__lead { margin: 6px 0 0; max-width: 74ch; color: #9aa3ad; font-size: 16px; }
  .kopf__zurueck { display: inline-flex; align-items: center; min-height: 44px; font-size: 16px; text-decoration: none; }
  .raster { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px 24px; }
  .werk { display: grid; gap: 10px; align-content: start; }
  .werk__kopf { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .werk h2 { margin: 0; font-size: 22px; line-height: 1.1; font-weight: 650; }
  .werk__meta { margin: 0; display: grid; justify-items: end; gap: 2px; color: #9aa3ad; font-size: 13px; }
  .werk__meta code { color: #c9a227; font-size: 13px; }
  .werk__text { margin: 0; color: #9aa3ad; font-size: 15px; min-height: 42px; }
  figure { margin: 0; }
  .werk__bild { display: grid; gap: 4px; }
  .werk__bild img { display: block; width: 100%; height: auto; border: 1px solid rgba(201, 162, 39, 0.4); border-radius: 8px; background: #0b0d10; }
  .werk__bild figcaption { color: #9aa3ad; font-size: 12px; letter-spacing: 0.04em; }
  .werk__bild--klein { width: 52%; }
  .werk__bild--klein figcaption { font-size: 11px; }
  @media (max-width: 1100px) {
    body { padding: 20px 18px 32px; }
    .raster { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 700px) {
    body { padding: 18px 16px 28px; }
    .raster { grid-template-columns: 1fr; gap: 28px; }
    .werk__text { min-height: 0; }
    .werk__bild--klein { width: 62%; }
  }
</style>
</head>
<body>
  <header class="kopf">
    <div>
      <p class="kopf__kicker">HausBoard · Dev · Kunst</p>
      <h1>Welle 1: sechs Keyarts</h1>
      <p class="kopf__lead">Eigene Vektorzeichnungen, 1920 × 1080, Palette aus der Design-Bibel. Jede Karte in voller Größe und halbiert; Titel und Text bleiben außerhalb des Bildes.</p>
    </div>
    <a class="kopf__zurueck" href="/dev/styleguide">Zum Styleguide</a>
  </header>
  <main class="raster">
${werke}
  </main>
</body>
</html>`;
}

export async function GET() {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || !isAdmin(viewer)) {
    return new Response(null, { status: 307, headers: { Location: "/" } });
  }
  return new Response(html(), {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
