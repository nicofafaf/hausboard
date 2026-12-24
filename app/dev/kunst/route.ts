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

const KARTEN = [
  {
    datei: "start-v1.svg",
    titel: "Start",
    alt: "Hochkantes Kartenmotiv: das Haus mit Familie im warmen Licht der Veranda",
    beschreibung: "Das Haus mit Familie, gleiche Welt wie das Keyart: Veranda, Garten, warmes Licht von links oben.",
  },
  {
    datei: "heute-v1.svg",
    titel: "Heute",
    alt: "Kalenderblatt und Aufgabenliste als gezeichnete Objekte auf einer Holzkonsole",
    beschreibung: "Kalenderblatt, Klemmbrett mit Aufgabenliste, Tasse und Stift auf einer Holzkonsole.",
  },
  {
    datei: "woche-v1.svg",
    titel: "Woche",
    alt: "Wochenplan mit sieben Feldern an der Wand, warm angestrahlt",
    beschreibung: "Sieben Felder wie ein Wochenplan an der Wand, warmes Licht, ein Tag hervorgehoben.",
  },
  {
    datei: "essen-v1.svg",
    titel: "Essen",
    alt: "Teller mit Gericht, Besteck und Kräutern auf gedunkeltem Holztisch",
    beschreibung: "Teller mit Gericht, Besteck, Kräuter und warme Lampe auf dunklem Holz.",
  },
  {
    datei: "kisten-v1.svg",
    titel: "Kisten",
    alt: "Holzkiste mit geöffnetem Deckel, Messingbeschlag und einem Rezeptblatt darin",
    beschreibung: "Holzkiste mit Deckel, Messingbeschlägen und einem Rezeptblatt, das oben herausschaut.",
  },
  {
    datei: "einkauf-v1.svg",
    titel: "Einkauf",
    alt: "Einkaufskorb aus Weide mit Brot, Gemüse und einer Milchflasche",
    beschreibung: "Einkaufskorb mit Brot, Gemüse und Milchflasche, Tuch über dem Rand.",
  },
  {
    datei: "haus-v1.svg",
    titel: "Haus",
    alt: "Haus im Schnitt mit drei warmen Etagen, Möbeln, Treppe und Messinglinien",
    beschreibung: "Haus im Schnitt mit warmen Etagen, Möbeln, Treppe und ruhigen Messinglinien.",
  },
  {
    datei: "personen-v1.svg",
    titel: "Personen",
    alt: "Drei gerahmte Familienporträts an der Wand über einer Konsole mit Kerze und Vase",
    beschreibung: "Familienporträt als drei warme Rahmen an der Wand über einer Holzkonsole.",
  },
  {
    datei: "tv-v1.svg",
    titel: "TV",
    alt: "Fernseher an der Wand mit warmem Bild, darunter eine schmale Konsole mit Fernbedienung",
    beschreibung: "Fernseher an der Wand mit warmem Bild, schmale Konsole darunter, Fernbedienung.",
  },
  {
    datei: "spiele-v1.svg",
    titel: "Spiele",
    alt: "Spielbrett mit Figuren, Würfeln und Karten auf einem Tisch unter warmem Licht",
    beschreibung: "Spielbrett mit Figuren und Würfeln auf dem Tisch, warmes Licht von oben.",
  },
  {
    datei: "familieparty-v1.svg",
    titel: "FamilieParty",
    alt: "Runder Tisch mit Karten, Chips und Gläsern, Stühle und warme Lichterkette",
    beschreibung: "Runder Tisch mit Karten, Chips und Gläsern, Stühle, warmes Partylicht.",
  },
  {
    datei: "muell-v1.svg",
    titel: "Müll",
    alt: "Drei Tonnen mit Etikettenschildern und Messingbeschlägen an der Wand",
    beschreibung: "Drei Tonnen mit Etikettenschildern und Messingbeschlägen an der Wand.",
  },
  {
    datei: "verlauf-v1.svg",
    titel: "Verlauf",
    alt: "Aufgeschlagenes Buch mit Zeilen und Lesezeichen auf einer Holzkonsole",
    beschreibung: "Aufgeschlagenes Heft mit Zeilen und Lesezeichen auf der Konsole.",
  },
  {
    datei: "mehr-v1.svg",
    titel: "Mehr",
    alt: "Schubladenschrank mit vier beschrifteten Fächern und Messinggriffen",
    beschreibung: "Schubladenschrank mit vier Fächern, Etiketten und Messinggriffen.",
  },
];

function kb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
}

function werkHtml(dir: string, urlBase: string, idPrefix: string, w: (typeof WERKE)[number], gross: [number, number], klein: [number, number]): string {
  const file = path.join(dir, w.datei);
  let size = 0;
  try {
    size = fs.statSync(file).size;
  } catch {
    size = 0;
  }
  const url = `${urlBase}/${w.datei}`;
  return `<article class="werk" id="${idPrefix}${w.datei.replace(".svg", "")}">
      <header class="werk__kopf">
        <h3>${w.titel}</h3>
        <p class="werk__meta"><code>${w.datei}</code><span>${kb(size)}</span></p>
      </header>
      <p class="werk__text">${w.beschreibung}</p>
      <figure class="werk__bild werk__bild--gross">
        <img src="${url}" width="${gross[0]}" height="${gross[1]}" alt="${w.alt}" loading="eager">
        <figcaption>${gross[0]} × ${gross[1]}</figcaption>
      </figure>
      <figure class="werk__bild werk__bild--klein">
        <img src="${url}" width="${klein[0]}" height="${klein[1]}" alt="" loading="eager">
        <figcaption>${klein[0]} × ${klein[1]}</figcaption>
      </figure>
    </article>`;
}

function html(): string {
  const root = path.join(process.cwd(), "public", "art");
  const werke = WERKE.map((w) => werkHtml(path.join(root, "keyart"), "/art/keyart", "keyart-", w, [1920, 1080], [960, 540])).join("\n");
  const karten = KARTEN.map((w) => werkHtml(path.join(root, "karten"), "/art/karten", "karte-", w, [768, 1024], [384, 512])).join("\n");

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kunst · Welle 1 und 2 · HausBoard</title>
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
  .abschnitt + .abschnitt { margin-top: 46px; padding-top: 34px; border-top: 1px solid rgba(201, 162, 39, 0.28); }
  .abschnitt__titel { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; margin: 0 0 18px; font-size: clamp(22px, 2vw, 30px); line-height: 1.1; font-weight: 650; }
  .abschnitt__titel span { color: #9aa3ad; font-size: 14px; font-weight: 500; letter-spacing: 0.04em; }
  .raster { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px 24px; }
  .raster--karten { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 26px 22px; }
  .werk { display: grid; gap: 10px; align-content: start; }
  .werk__kopf { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .werk h2, .werk h3 { margin: 0; font-size: 22px; line-height: 1.1; font-weight: 650; }
  .werk__meta { margin: 0; display: grid; justify-items: end; gap: 2px; color: #9aa3ad; font-size: 13px; }
  .werk__meta code { color: #c9a227; font-size: 13px; }
  .werk__text { margin: 0; color: #9aa3ad; font-size: 15px; min-height: 42px; }
  figure { margin: 0; }
  .werk__bild { display: grid; gap: 4px; }
  .werk__bild img { display: block; width: 100%; height: auto; border: 1px solid rgba(201, 162, 39, 0.4); border-radius: 8px; background: #0b0d10; }
  .werk__bild figcaption { color: #9aa3ad; font-size: 12px; letter-spacing: 0.04em; }
  .werk__bild--klein { width: 52%; }
  .werk__bild--klein figcaption { font-size: 11px; }
  .raster--karten .werk__bild--klein { width: 50%; }
  @media (max-width: 1100px) {
    body { padding: 20px 18px 32px; }
    .raster { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .raster--karten { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 700px) {
    body { padding: 18px 16px 28px; }
    .raster, .raster--karten { grid-template-columns: 1fr; gap: 28px; }
    .werk__text { min-height: 0; }
    .werk__bild--klein { width: 62%; }
    .raster--karten .werk__bild--klein { width: 50%; }
  }
</style>
</head>
<body>
  <header class="kopf">
    <div>
      <p class="kopf__kicker">HausBoard · Dev · Kunst</p>
      <h1>Wellen 1 und 2: Keyarts und Karten</h1>
      <p class="kopf__lead">Eigene Vektorzeichnungen, Palette aus der Design-Bibel. Erst die sechs Keyarts in 1920 × 1080, darunter alle vierzehn hochkanten Karten in 768 × 1024. Jedes Bild in voller Größe und halbiert; Titel und Text bleiben außerhalb des Bildes.</p>
    </div>
    <a class="kopf__zurueck" href="/dev/styleguide">Zum Styleguide</a>
  </header>
  <section class="abschnitt" id="keyarts">
    <h2 class="abschnitt__titel">Keyarts <span>1920 × 1080 · Welle 1</span></h2>
    <div class="raster">
${werke}
    </div>
  </section>
  <section class="abschnitt" id="karten">
    <h2 class="abschnitt__titel">Karten <span>768 × 1024 · Welle 2, Teile A und B</span></h2>
    <div class="raster raster--karten">
${karten}
    </div>
  </section>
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
