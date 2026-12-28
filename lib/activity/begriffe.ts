/**
 * Activity-Begriffe-Bibliothek (Phase A).
 *
 * Mindestens 600 Begriffe, getrennt nach Stufe 3 (leicht), 4 (mittel) und
 * 5 (schwer) sowie sechs Themen für die Kartenrücken. Jeder Begriff hat
 * optionale Tabu-Hinweise für die Beschreiben-Kontrolle. IDs sind stabil.
 */
import type { ActivityTerm } from "./pool";

export type BegriffKategorie =
  | "alltag"
  | "wortspiel"
  | "sport-koerper"
  | "technik-it"
  | "filme-serien"
  | "reise-essen";

export type BegriffStufe = 3 | 4 | 5;

export interface Begriff {
  id: string;
  begriff: string;
  kategorie: BegriffKategorie;
  stufe: BegriffStufe;
  tabuHints: string[];
}

export const BEGRIFF_KATEGORIEN: readonly BegriffKategorie[] = [
  "alltag",
  "wortspiel",
  "sport-koerper",
  "technik-it",
  "filme-serien",
  "reise-essen",
];

export const BEGRIFF_KATEGORIE_LABEL: Record<BegriffKategorie, string> = {
  alltag: "Alltag",
  wortspiel: "Wortspiel",
  "sport-koerper": "Sport & Körper",
  "technik-it": "Technik & IT",
  "filme-serien": "Filme & Serien",
  "reise-essen": "Reise & Essen",
};

export const BEGRIFF_STUFEN: readonly BegriffStufe[] = [3, 4, 5];

const WORTE: Record<BegriffKategorie, Record<BegriffStufe, string[]>> = {
  alltag: {
    3: [
      "Küche", "Kühlschrank", "Waschmaschine", "Staubsauger", "Bett", "Kissen", "Decke",
      "Vorhang", "Fenster", "Türklinke", "Schlüssel", "Briefkasten", "Mülleimer", "Besen",
      "Wäscheständer", "Bügeleisen", "Zahnbürste", "Handtuch", "Seife", "Dusche", "Badewanne",
      "Spiegel", "Schrank", "Schublade", "Treppe", "Türschild", "Fußmatte", "Gießkanne",
      "Blumentopf", "Kerze", "Taschenlampe", "Regenschirm", "Brille", "Portemonnaie",
      "Einkaufstasche", "Wecker",
    ],
    4: [
      "Haushaltskasse", "Wochenplanung", "Nachbarschaft", "Paketannahme", "Altglascontainer",
      "Sperrmüll", "Stromzähler", "Sicherungskasten", "Heizkörper", "Thermostat",
      "Rauchmelder", "Klingelknopf", "Briefkastenschlüssel", "Schuhregal", "Kleiderbügel",
      "Faltenwurf", "Kopfhörer", "Ladekabel", "Steckdosenleiste", "Verlängerungskabel",
      "Werkzeugkasten", "Akkuschrauber", "Wasserwaage", "Gartenschlauch", "Rasenmäher",
      "Komposthaufen", "Vogelhäuschen", "Fahrradschloss", "Satteltasche", "Putzplan",
      "Vorratsdose", "Kaffeefilter", "Teekanne", "Frühstücksbrett",
    ],
    5: [
      "Mietvertrag", "Nebenkostenabrechnung", "Hausordnung", "Renovierungsplan",
      "Umzugskartons", "Möbelaufbauanleitung", "Rezeptgebühr", "Terminvereinbarung",
      "Behördengang", "Steuererklärung", "Versicherungsbescheid", "Kündigungsfrist",
      "Wohnungsbesichtigung", "Schlüsselübergabe", "Grundbuchauszug", "Energieausweis",
      "Handwerkertermin", "Strompreisbremse", "Mülltrennungssystem", "Flickzeug",
      "Sicherheitsdatenblatt", "Gebrauchsanweisung", "Reklamationsfrist", "Garantieschein",
      "Reparaturannahme", "Lieferantenwechsel", "Preisvergleich", "Haushaltsbuch",
      "Stromsparprogramm", "Nachhaltigkeitsbericht", "Pfandflaschenrückgabe",
      "Wäschepflegesymbol", "Montageanleitung",
    ],
  },
  wortspiel: {
    3: [
      "Wort", "Buchstabe", "Silbe", "Satz", "Frage", "Antwort", "Reim", "Rätsel", "Witz",
      "Lachen", "Flüstern", "Rufen", "Schweigen", "Erzählen", "Buch", "Titel", "Zeitung",
      "Geschichte", "Name", "Zahl", "Alphabet", "Punkt", "Komma", "Ausrufezeichen",
      "Fragezeichen", "Anfang", "Ende", "Mitte", "Buchstabe", "Wörterbuch", "Sprache",
      "Stimme", "Laut", "Klang",
    ],
    4: [
      "Wortspiel", "Doppeldeutig", "Worttrennung", "Silbenrätsel", "Kreuzworträtsel",
      "Buchstabensalat", "Anagramm", "Wortkette", "Satzbau", "Überschrift", "Untertitel",
      "Vorlesen", "Nachsprechen", "Stimmungswechsel", "Erzählperspektive", "Wortwitz",
      "Sprachgefühl", "Redensart", "Sprichwort", "Zungenbrecher", "Buchstabieren",
      "Reimwort", "Gegenteil", "Oberbegriff", "Stichwort", "Schlagzeile", "Lesepause",
      "Betonung", "Dialekt", "Fremdwort", "Lehnwort", "Wortstamm", "Mehrzahl",
      "Einzahl", "Zeitform",
    ],
    5: [
      "Sprachmelodie", "Bedeutungswandel", "Wortneuschöpfung", "Doppelbedeutung",
      "Ironie", "Sarkasmus", "Metapher", "Vergleich", "Übertreibung", "Untertreibung",
      "Rhetorische Frage", "Erzählstrang", "Spannungsbogen", "Wendepunkt", "Doppelgänger",
      "Wortklauberei", "Begriffsbestimmung", "Ausdrucksweise", "Satzgefüge",
      "Konjunktiv", "Passivform", "Steigerungsform", "Zusammensetzung", "Ableitung",
      "Kurzwort", "Scheinanglizismus", "Kontextwechsel", "Buchstabenrätsel",
      "Sprachspielerei", "Wortkreuzung", "Doppelsinn", "Anspielung", "Stilmittel",
      "Textverständnis",
    ],
  },
  "sport-koerper": {
    3: [
      "Ball", "Tor", "Laufen", "Springen", "Werfen", "Fangen", "Schwimmen", "Radfahren",
      "Fuß", "Hand", "Kopf", "Arm", "Bein", "Rücken", "Bauch", "Schulter", "Knie",
      "Ellbogen", "Finger", "Zehen", "Auge", "Ohr", "Nase", "Mund", "Zähne", "Haare",
      "Herz", "Lunge", "Muskel", "Knochen", "Schnelligkeit", "Ausdauer", "Mannschaft",
      "Schiedsrichter", "Trainer",
    ],
    4: [
      "Hürdenlauf", "Staffelstab", "Elfmeter", "Freistoß", "Eckball", "Spielzug",
      "Ballwechsel", "Aufwärmen", "Dehnen", "Liegestütz", "Kniebeuge", "Seilspringen",
      "Balance", "Gleichgewicht", "Wurfkreis", "Sprungbrett", "Kletterwand", "Turnhalle",
      "Sportplatz", "Laufbahn", "Zielgerade", "Zwischenzeit", "Pulsfrequenz",
      "Atemtechnik", "Regeneration", "Trinkpause", "Taktiktafel", "Spielertausch",
      "Foulspiel", "Gelbe Karte", "Abseitsfalle", "Slalomlauf", "Bergsteigen",
      "Radrennen",
    ],
    5: [
      "Marathonvorbereitung", "Intervalltraining", "Kraftausdauer", "Sprinttechnik",
      "Schwimmstil", "Kraulschwimmen", "Ausdauerleistung", "Belastungssteuerung",
      "Erschöpfungszustand", "Koordinationsübung", "Reaktionsvermögen", "Sprungkraft",
      "Bewegungsablauf", "Muskelkater", "Regenerationsphase", "Wettkampfstrategie",
      "Mannschaftsgeist", "Schiedsrichterentscheidung", "Abseitsstellung", "Zweikampf",
      "Flankenlauf", "Kopfballverlängerung", "Stangenarbeit", "Zonenverteidigung",
      "Spielaufbau", "Angriffswelle", "Defensivarbeit", "Zeitfahrten", "Höhenanpassung",
      "Körperwahrnehmung", "Fitnesszustand", "Trainingsplan", "Leistungsdiagnostik",
      "Beweglichkeit",
    ],
  },
  "technik-it": {
    3: [
      "Computer", "Maus", "Tastatur", "Bildschirm", "Drucker", "Telefon", "Handy", "Tablet",
      "Kabel", "Stecker", "Akku", "Knopf", "Lichtschalter", "Fernbedienung", "Lautsprecher",
      "Kamera", "Roboter", "Internet", "WLAN", "Passwort", "Datei", "Ordner", "E-Mail",
      "Nachricht", "Foto", "Video", "Musik", "Kopfhörer", "Uhr", "Rechner", "Taschenrechner",
      "Lampe", "Batterie", "Sicherung",
    ],
    4: [
      "Festplatte", "Speicherkarte", "USB-Stick", "Ladekabel", "Datenkabel", "Netzwerk",
      "Router", "Server", "Cloudspeicher", "Sicherungskopie", "Software", "Update",
      "Herunterladen", "Hochladen", "Bildschirmfoto", "Zwischenablage", "Suchmaschine",
      "Webseite", "Link", "Benutzerkonto", "Anmeldedaten", "Zwei-Faktor", "Virenschutz",
      "Firewall", "Programmiersprache", "Schleife", "Bedingung", "Variable", "Datenbank",
      "Tabelle", "Diagramm", "Druckerpatrone", "Scanner", "Beamer",
      "Smartphone-Foto",
    ],
    5: [
      "Verschlüsselung", "Datenübertragung", "Schnittstelle", "Betriebssystem",
      "Speicherverwaltung", "Rechenleistung", "Netzwerkprotokoll", "Datenschutzgrundlage",
      "Zugriffsberechtigung", "Sicherheitslücke", "Aktualisierungsprozess",
      "Fehlermeldung", "Systemabsturz", "Wiederherstellung", "Cloudarchitektur",
      "Verschlüsselungsstandard", "Digitalisierung", "Automatisierung", "Künstliche Intelligenz",
      "Datenauswertung", "Systemarchitektur", "Quellcodeverwaltung", "Versionskontrolle",
      "Testumgebung", "Produktivsystem", "Lastverteilung", "Ausfallsicherheit",
      "Datenintegrität", "Synchronisierung", "Authentifizierung", "Berechtigungskonzept",
      "Backupstrategie", "Schnittstellendokumentation", "Programmbibliothek",
      "Netzwerkverkehr",
    ],
  },
  "filme-serien": {
    3: [
      "Kino", "Film", "Leinwand", "Popcorn", "Eintrittskarte", "Schauspieler", "Regisseur",
      "Kamera", "Szene", "Startfilm", "Abspann", "Titelmusik", "Komödie", "Drama",
      "Krimi", "Western", "Zeichentrick", "Dokumentation", "Nachrichten", "Werbung",
      "Folge", "Staffel", "Serie", "Vorschau", "Synchronstimme", "Drehbuch", "Maske",
      "Kostüm", "Bühne", "Theater", "Held", "Bösewicht", "Spannung", "Pointe",
      "Lachsalve",
    ],
    4: [
      "Kamerafahrt", "Zeitraffer", "Rückblende", "Parallelmontage", "Drehort", "Filmriss",
      "Hauptdarsteller", "Nebenrolle", "Stuntman", "Spezialeffekt", "Trickaufnahme",
      "Filmmusik", "Geräuschkulisse", "Synchronisation", "Untertitel", "Erzählstimme",
      "Krimiserie", "Sitcom", "Liebesfilm", "Abenteuerfilm", "Science-Fiction",
      "Tierdokumentation", "Talkshow", "Quizsendung", "Fernsehpreis", "Kritikerlob",
      "Kultfilm", "Neuverfilmung", "Filmfestival", "Dreharbeiten", "Schlüsselszene",
      "Staffelfinale", "Titelrolle", "Gastauftritt",
    ],
    5: [
      "Regieanweisung", "Kameraperspektive", "Schnitttechnik", "Spannungsaufbau",
      "Drehbuchfassung", "Besetzungsliste", "Produktionsdesign", "Maskenbildner",
      "Filmmontage", "Tonspur", "Vorspann", "Rahmenhandlung", "Perspektivwechsel",
      "Charakterentwicklung", "Handlungsstrang", "Wendepunkt", "Überraschungsende",
      "Off-Sprecher", "Generaltitel", "Kostümbild", "Szenenaufbau", "Lichtsetzung",
      "Stuntkoordination", "Spezialeffektabteilung", "Farbkorrektur", "Filmkritik",
      "Genrewechsel", "Ensemblefilm", "Fernsehformat", "Serienkonzept",
      "Episodenstruktur", "Dialogregie", "Nachvertonung", "Kulissenbild",
      "Premierenfeier",
    ],
  },
  "reise-essen": {
    3: [
      "Koffer", "Rucksack", "Bahnsteig", "Zug", "Flugzeug", "Flughafen", "Fahrkarte",
      "Hotel", "Zimmer", "Strand", "Meer", "Berg", "See", "Zelt", "Landkarte",
      "Sonnenbrille", "Badeanzug", "Handtuch", "Brot", "Käse", "Apfel", "Banane",
      "Suppe", "Salat", "Nudeln", "Pizza", "Eis", "Kuchen", "Kaffee", "Tee", "Wasser",
      "Frühstück", "Mittagessen", "Abendessen", "Restaurant",
    ],
    4: [
      "Gepäckband", "Sicherheitskontrolle", "Reisepass", "Bordkarte", "Sitzplatz",
      "Fensterplatz", "Gangplatz", "Verspätung", "Anschlusszug", "Umstieg", "Fahrplan",
      "Haltestelle", "Rundfahrt", "Stadtführung", "Sehenswürdigkeit", "Aussichtspunkt",
      "Wanderweg", "Bergbahn", "Fähre", "Hafen", "Insel", "Buchung", "Rezeption",
      "Frühstücksbuffet", "Speisekarte", "Tagesgericht", "Beilage", "Nachtisch",
      "Gewürz", "Soße", "Pfannkuchen", "Backofen", "Kochtopf", "Schneidebrett",
      "Picknick",
    ],
    5: [
      "Reiseplanung", "Urlaubsbudget", "Stornierungsbedingungen", "Reiseversicherung",
      "Fernweh", "Zeitverschiebung", "Jetlag", "Rucksacktour", "Bahnreise", "Fernreise",
      "Kulturschock", "Sprachbarriere", "Stadtviertel", "Nachtwanderung", "Gipfelkreuz",
      "Höhenluft", "Meeresbrise", "Gezeitenwechsel", "Hafenspezialität", "Streetfood",
      "Gewürzmischung", "Zubereitungsart", "Geschmacksrichtung", "Nachspeise",
      "Hauptgang", "Vorspeise", "Menüfolge", "Tischreservierung", "Kellnerruf",
      "Trinkgeld", "Mahlzeit", "Genussreise", "Kulinarik", "Reisebericht",
      "Erinnerungsfoto",
    ],
  },
};

function buildBegriffe(): Begriff[] {
  const out: Begriff[] = [];
  const seen = new Set<string>();
  for (const kategorie of BEGRIFF_KATEGORIEN) {
    for (const stufe of BEGRIFF_STUFEN) {
      for (const roh of WORTE[kategorie][stufe]) {
        const begriff = roh.trim();
        const key = begriff.toLowerCase();
        if (!begriff || seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: `${kategorie}-${stufe}-${String(out.length + 1).padStart(3, "0")}`,
          begriff,
          kategorie,
          stufe,
          tabuHints: [
            `${begriff} nicht nennen`,
            `Keine Wortteile aus „${begriff}“`,
          ],
        });
      }
    }
  }
  return out;
}

export const BEGRIFFE: readonly Begriff[] = buildBegriffe();

/** Bibliothek als Activity-Begriffe für das serverseitige Deck. */
export const BEGRIFF_TERMS: readonly ActivityTerm[] = BEGRIFFE.map((eintrag) => ({
  id: `lib-${eintrag.id}`,
  term: eintrag.begriff,
  category: "beschreiben",
  difficulty: eintrag.stufe === 3 ? "leicht" : "schwer",
  thema: eintrag.kategorie,
  stufe: eintrag.stufe,
  tabuHints: eintrag.tabuHints,
}));

export function begriffTerm(eintrag: Begriff): ActivityTerm {
  return {
    id: `lib-${eintrag.id}`,
    term: eintrag.begriff,
    category: "beschreiben",
    difficulty: eintrag.stufe === 3 ? "leicht" : "schwer",
    thema: eintrag.kategorie,
    stufe: eintrag.stufe,
    tabuHints: eintrag.tabuHints,
  };
}

export function begriffById(id: string): Begriff | undefined {
  return BEGRIFFE.find((eintrag) => eintrag.id === id);
}

export function begriffAnzahl(kategorie?: BegriffKategorie, stufe?: BegriffStufe): number {
  return BEGRIFFE.filter(
    (eintrag) => (!kategorie || eintrag.kategorie === kategorie) && (!stufe || eintrag.stufe === stufe),
  ).length;
}

/** Neues gemischtes Bibliotheks-Deck, verbrauchte IDs werden übersprungen. */
export function begriffDeck(
  random: () => number = Math.random,
  verbraucht: readonly string[] = [],
): ActivityTerm[] {
  const used = new Set(verbraucht);
  const deck = BEGRIFF_TERMS.filter((entry) => !used.has(entry.id));
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    [deck[index], deck[swap]] = [deck[swap]!, deck[index]!];
  }
  return deck;
}
