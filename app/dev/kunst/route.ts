import fs from "node:fs";
import path from "node:path";
import { getViewer } from "@/lib/auth";
import { isAdmin } from "@/lib/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Neue KI-Keyarts (1920 × 1080) der Runde „Keyarts und Kartenmotive“ (docs/asset-herkunft.md). */
const WERKE = [
  {
    datei: "tag-detail.jpg",
    titel: "Dein Tag",
    alt: "Schreibtisch bei Nacht mit Messinglampe, leeren Karten, Notizbuch und Teetasse",
    beschreibung: "Schreibtisch bei Nacht: Messinglampe, leere Aufgabenkarten, Notizbuch und Tee.",
  },
  {
    datei: "woche-detail.jpg",
    titel: "Woche",
    alt: "Wochenplan aus dunklem Holz mit sieben Messingklammern, Kerze und Lavendel bei Nacht",
    beschreibung: "Wochenplan aus Holz mit Messingklammern an einem Tisch bei Kerzenlicht.",
  },
  {
    datei: "mehr-detail.jpg",
    titel: "Mehr",
    alt: "Dunkle Kommode mit vielen Schubfächern und Messingknäufen im warmen Lampenlicht",
    beschreibung: "Alte Kommode mit Schubfächern und Messingknäufen, Messinglampe, Kartenstapel.",
  },
  {
    datei: "fernbedienung-detail.jpg",
    titel: "Fernbedienung",
    alt: "Schwarze Fernbedienung mit Messingknöpfen auf einem Tisch, dahinter ein warm leuchtender Fernseher",
    beschreibung: "Fernbedienung mit Messingknöpfen, der Fernseher leuchtet weich im Hintergrund.",
  },
  {
    datei: "spiele-bereich-detail.jpg",
    titel: "Spiele",
    alt: "Spieltisch im Wohnzimmer bei Nacht mit Brett, Karten, Messingwürfeln und Glocke",
    beschreibung: "Spieltisch im Wohnzimmer: Brett, Karten, Messingwürfel, Glocke, warme Lichter.",
  },
  {
    datei: "koppeln-detail.jpg",
    titel: "Koppeln",
    alt: "Dunkles Wohnzimmer bei Nacht mit Fernseher voller warmem Licht und Handy auf dem Tisch",
    beschreibung: "Fernseher mit warmem Bokeh an der Wand, Handy leuchtet auf dem Tisch.",
  },
  {
    datei: "essen-box-detail.jpg",
    titel: "Kiste",
    alt: "Offene Holzkiste mit Rezeptkarten, Rosmarin und Messinglöffel auf einer Küchenanrichte bei Nacht",
    beschreibung: "Offene Rezeptkiste mit Karten, Rosmarin und Messinglöffel.",
  },
  {
    datei: "essen-sammlung-detail.jpg",
    titel: "Sammlung",
    alt: "Offenes Rezeptbuch mit Karten, Messingring und Lampenlicht auf dunklem Holztisch",
    beschreibung: "Offenes Rezeptbuch mit Karten, Messingring und Lampe.",
  },
  {
    datei: "essen-duell-detail.jpg",
    titel: "Koch-Duell",
    alt: "Zwei gefüllte Teller auf dunklem Holztisch, dazwischen eine Kerze im Messingleuchter",
    beschreibung: "Zwei Teller, Kerze im Messingleuchter, Messerbesteck auf Leinen.",
  },
  {
    datei: "zug-ziehen-detail.jpg",
    titel: "Wochenzug",
    alt: "Kleine Holztrommel mit Messingkurbel und gefalteten Losen auf einem Tisch bei Nacht",
    beschreibung: "Holztrommel mit Messingkurbel, Lose, Messingschale und Glocke.",
  },
  {
    datei: "sonntag-ritual-detail.jpg",
    titel: "Sonntag",
    alt: "Gedeckter Tisch am Fenster mit Kerze, aufgeschlagenem Tagebuch, Kaffee und Messingglocke",
    beschreibung: "Sonntagstisch am Fenster: Kerze, Tagebuch, Kaffee, Messingglocke.",
  },
  {
    datei: "erinnerung-abend-detail.jpg",
    titel: "Erinnerung",
    alt: "Abendlicher Flur mit Messinglampe, Schlüsseltablett, Jacke und Korb",
    beschreibung: "Flur bei Nacht: Messinglampe, Schlüssel, Jacke, Korb.",
  },
  {
    datei: "muell-handy-detail.jpg",
    titel: "Müll",
    alt: "Tonne und Papierbündel an einem Holztor im Hinterhof bei Nacht, warme Laterne",
    beschreibung: "Tonne und Papierbündel am Gartentor, warme Laterne, nasses Pflaster.",
  },
];

/** Neue Kartenmotive (768 × 1024) der Bühnen-Seiten Mehr, TV und Spiele. */
const KARTEN = [
  {
    datei: "woche-v2.jpg",
    titel: "Woche",
    alt: "Hochkantes Kartenmotiv: hölzerner Wochenplan mit Messingklammern und Kerze bei Nacht",
    beschreibung: "Wochenplan aus Holz, Messingklammern, Kerze und Lavendel.",
  },
  {
    datei: "verlauf-v2.jpg",
    titel: "Verlauf",
    alt: "Hochkantes Kartenmotiv: offenes Notizbuch mit Messing-Lesezeichen und Füller bei Lampenlicht",
    beschreibung: "Offenes Notizbuch mit Messing-Lesezeichen und Füller.",
  },
  {
    datei: "einkauf-v2.jpg",
    titel: "Einkauf",
    alt: "Hochkantes Kartenmotiv: Weidenkorb mit Brot, Gemüse, Milchflasche und Leinentuch",
    beschreibung: "Weidenkorb mit Brot, Lauch, Milchflasche und Leinentuch.",
  },
  {
    datei: "muell-v2.jpg",
    titel: "Müll",
    alt: "Hochkantes Kartenmotiv: dunkle Tonne mit Papierbündel an der Mauer bei Nacht",
    beschreibung: "Tonne, Papierbündel und Kartons im warmen Laternenlicht.",
  },
  {
    datei: "verwalten-v2.jpg",
    titel: "Verwalten",
    alt: "Hochkantes Kartenmotiv: dunkles Schlüsselbrett mit Messinghaken und Schlüsseln",
    beschreibung: "Schlüsselbrett mit Messinghaken, Schlüsseln und warmem Licht.",
  },
  {
    datei: "einstellungen-v2.jpg",
    titel: "Einstellungen",
    alt: "Hochkantes Kartenmotiv: Messing-Drehregler an einer dunklen Wand bei warmem Licht",
    beschreibung: "Messing-Drehregler und Schalter auf dunklem Grund.",
  },
  {
    datei: "koppeln-v2.jpg",
    titel: "Koppeln",
    alt: "Hochkantes Kartenmotiv: Handy und Fernbedienung mit Messingknöpfen auf dunklem Tisch",
    beschreibung: "Handy und Fernbedienung mit Messingknöpfen auf dunklem Holz.",
  },
  {
    datei: "steuern-v2.jpg",
    titel: "Steuern",
    alt: "Hochkantes Kartenmotiv: Fernbedienung mit runden Messingknöpfen auf dunklem Holz",
    beschreibung: "Fernbedienung mit runden Messingknöpfen im Lampenlicht.",
  },
  {
    datei: "uebersicht-v2.jpg",
    titel: "Übersicht",
    alt: "Hochkantes Kartenmotiv: Fernseher mit warmem Lichtfeld über einer dunklen Kommode bei Nacht",
    beschreibung: "Fernseher mit warmem Lichtfeld über der Kommode, Messinglampe.",
  },
  {
    datei: "familieparty-v2.jpg",
    titel: "FamilieParty",
    alt: "Hochkantes Kartenmotiv: runder Tisch mit Karten, Würfeln und Gläsern im warmen Licht",
    beschreibung: "Runder Tisch mit Karten, Würfeln, Gläsern und Lichterkette.",
  },
  {
    datei: "activity-v2.jpg",
    titel: "Activity",
    alt: "Hochkantes Kartenmotiv: Kartenstapel, Zeichenpapier mit Bleistift, Messing-Sanduhr und Lampe auf dunklem Holz",
    beschreibung: "Kartenstapel, Zeichenpapier, Sanduhr und Messinglampe.",
  },
  {
    datei: "solo-v2.jpg",
    titel: "Solo",
    alt: "Hochkantes Kartenmotiv: Spielbrett mit Figuren und Karten für eine Person unter der Messinglampe",
    beschreibung: "Spielbrett für eine Person, Karten, Würfel, Messinglampe.",
  },
  {
    datei: "partie-v2.jpg",
    titel: "Partie",
    alt: "Hochkantes Kartenmotiv: fächerförmig gelegte Spielkarten mit Messingrücken und Würfeln",
    beschreibung: "Fächer aus Spielkarten, Würfel und Messingmarke.",
  },
  {
    datei: "bestenliste-v2.jpg",
    titel: "Bestenliste",
    alt: "Hochkantes Kartenmotiv: polnischer Messingpokal mit Lorbeerzweig auf dunklem Holz",
    beschreibung: "Messingpokal mit Lorbeerzweig im warmen Licht.",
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
  return `<article class="werk" id="${idPrefix}${w.datei.replace(/\.[a-z]+$/, "")}">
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
  const werke = WERKE.map((w) => werkHtml(path.join(root, "keyart", "start"), "/art/keyart/start", "keyart-", w, [1920, 1080], [960, 540])).join("\n");
  const karten = KARTEN.map((w) => werkHtml(path.join(root, "karten"), "/art/karten", "karte-", w, [768, 1024], [384, 512])).join("\n");

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kunst · Keyarts und Kartenmotive · HausBoard</title>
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
      <h1>Keyarts und Kartenmotive</h1>
      <p class="kopf__lead">Die neuen KI-Bilder der Runde „Keyarts und Kartenmotive“: 13 Keyarts in 1920 × 1080, darunter 14 hochkante Kartenmotive in 768 × 1024 (mit dem Activity-Motiv). Jedes Bild in voller Größe und halbiert; Titel und Text bleiben außerhalb des Bildes. Herkunft und SHA-256 stehen in docs/asset-herkunft.md.</p>
    </div>
    <a class="kopf__zurueck" href="/dev/styleguide">Zum Styleguide</a>
  </header>
  <section class="abschnitt" id="keyarts">
    <h2 class="abschnitt__titel">Keyarts <span>1920 × 1080</span></h2>
    <div class="raster">
${werke}
    </div>
  </section>
  <section class="abschnitt" id="karten">
    <h2 class="abschnitt__titel">Kartenmotive <span>768 × 1024</span></h2>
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
