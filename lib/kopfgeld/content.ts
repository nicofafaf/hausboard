import type { DuellId, SabotageKarte } from "./types";

export interface Schaetzfrage {
  id: string;
  frage: string;
  antwort: number;
  einheit: string;
}

export interface Kategorie {
  id: string;
  kategorie: string;
  buchstabe: string;
  antworten: readonly string[];
}

export interface GlueckPechEintrag {
  id: string;
  text: string;
}

export interface SyndikatEintrag {
  id: string;
  text: string;
}

export const KARTEN_LABEL: Record<SabotageKarte, string> = {
  SPIEGEL: "Spiegel",
  ZOLL: "Zoll",
  FESSEL: "Fessel",
  SCHILD: "Schild",
  TAUSCH: "Tausch",
  BLINDER_WURF: "Blinder Wurf",
  DOPPELDRUCK: "Doppeldruck",
  ZIELWECHSEL: "Zielwechsel",
};

export const KARTEN_TEXT: Record<SabotageKarte, string> = {
  SPIEGEL: "Wirf eine Karte zurück.",
  ZOLL: "Ein Chip weg, sonst ein Feld.",
  FESSEL: "Ein Feld zurück, nächster Wurf −2.",
  SCHILD: "Blockiere eine Karte.",
  TAUSCH: "Tausche Plätze, ab Feld 6.",
  BLINDER_WURF: "Nächster Wurf ohne Vorschau.",
  DOPPELDRUCK: "Zwei Felder zurück.",
  ZIELWECHSEL: "Tausche die Mission.",
};

export const DUELL_LABEL: Record<DuellId, string> = {
  LICHTSCHLAG: "Lichtschlag",
  TRESOR_ZAHL: "Tresor-Zahl",
  HERZSCHLAG_STOPP: "Herzschlag-Stopp",
  HOHE_KANTE: "Hohe Kante",
  KATEGORIE_BLITZ: "Kategorie-Blitz",
};

export const DUELL_IDS: readonly DuellId[] = [
  "LICHTSCHLAG",
  "TRESOR_ZAHL",
  "HERZSCHLAG_STOPP",
  "HOHE_KANTE",
  "KATEGORIE_BLITZ",
];

export const MISSION_LABEL = {
  JAEGER: "Jäger",
  ZOCKER: "Zocker",
  SCHATTEN: "Schatten",
  UEBERLEBENDER: "Überlebender",
  DUELLANT: "Duellant",
  SYNDIKAT_CHEF: "Syndikat-Chef",
} as const;

export const MISSION_TEXT = {
  JAEGER: "Gewinne zwei Arena-Duelle.",
  ZOCKER: "Zwei erfolgreiche Bankaktionen.",
  SCHATTEN: "Spiele zwei Sabotagen, ohne Kopfgeld zu tragen.",
  UEBERLEBENDER: "Überstehe drei Treffer oder Arena-Niederlagen.",
  DUELLANT: "Bestreite drei Duelle.",
  SYNDIKAT_CHEF: "Löse zweimal ein Syndikat-Feld aus.",
} as const;

export const SCHAETZFRAGEN: readonly Schaetzfrage[] = [
  { id: "q01", frage: "Wie viele Zähne hat ein erwachsener Mensch?", antwort: 32, einheit: "Zähne" },
  { id: "q02", frage: "Wie viele Minuten hat ein Tag?", antwort: 1440, einheit: "Minuten" },
  { id: "q03", frage: "Wie viele Tasten hat ein Klavier?", antwort: 88, einheit: "Tasten" },
  { id: "q04", frage: "Wie hoch ist der Eiffelturm mit Antenne?", antwort: 330, einheit: "Meter" },
  { id: "q05", frage: "Wie viele Bundesländer hat Deutschland?", antwort: 16, einheit: "Länder" },
  { id: "q06", frage: "Wie viele Liter Blut hat ein erwachsener Mensch?", antwort: 5, einheit: "Liter" },
  { id: "q07", frage: "Wie viele Knochen hat ein erwachsener Mensch?", antwort: 206, einheit: "Knochen" },
  { id: "q08", frage: "Wie viele Sekunden hat eine Stunde?", antwort: 3600, einheit: "Sekunden" },
  { id: "q09", frage: "Wie viele Planeten hat unser Sonnensystem?", antwort: 8, einheit: "Planeten" },
  { id: "q10", frage: "Wie viele Stufen führen zur Kölner Domplattform?", antwort: 533, einheit: "Stufen" },
  { id: "q11", frage: "Wie hoch ist der Olymp?", antwort: 2917, einheit: "Meter" },
  { id: "q12", frage: "Wie lang ist der Rhein?", antwort: 1233, einheit: "Kilometer" },
  { id: "q13", frage: "Wie viele Menschen leben in Deutschland?", antwort: 84000000, einheit: "Menschen" },
  { id: "q14", frage: "Wie viele Liter fasst ein Standardeimer?", antwort: 10, einheit: "Liter" },
  { id: "q15", frage: "Wie weit ist der Mond durchschnittlich entfernt?", antwort: 384400, einheit: "Kilometer" },
  { id: "q16", frage: "Wie lange dauert eine Profiboxrunde?", antwort: 180, einheit: "Sekunden" },
  { id: "q17", frage: "Wie viele Felder hat ein Schachbrett?", antwort: 64, einheit: "Felder" },
  { id: "q18", frage: "Wie viele Spieler stehen im Fußball auf dem Platz?", antwort: 11, einheit: "Spieler" },
  { id: "q19", frage: "Wie viele Liter Milch gibt eine Kuh am Tag?", antwort: 25, einheit: "Liter" },
  { id: "q20", frage: "Wie viele Grad hat ein Vollkreis?", antwort: 360, einheit: "Grad" },
  { id: "q21", frage: "Wie hoch ist der Mount Everest?", antwort: 8849, einheit: "Meter" },
  { id: "q22", frage: "Wie lang ist ein Marathon?", antwort: 42.195, einheit: "Kilometer" },
  { id: "q23", frage: "Wie schwer ist eine 1-Euro-Münze?", antwort: 7.5, einheit: "Gramm" },
  { id: "q24", frage: "Wie viele Jahre dauert eine Olympiade?", antwort: 4, einheit: "Jahre" },
  { id: "q25", frage: "Wie viele Saiten hat eine klassische Gitarre?", antwort: 6, einheit: "Saiten" },
  { id: "q26", frage: "Wie viele Liter fasst ein Olympia-Schwimmbecken?", antwort: 2500000, einheit: "Liter" },
  { id: "q27", frage: "Wie viele Tage hat ein Schaltjahr?", antwort: 366, einheit: "Tage" },
  { id: "q28", frage: "Wie viele Liter fasst ein Barrique-Weinfass?", antwort: 225, einheit: "Liter" },
  { id: "q29", frage: "Wie viele Saiten hat eine Violine?", antwort: 4, einheit: "Saiten" },
  { id: "q30", frage: "Wie viele Tasten hat eine Standardtastatur mit Ziffernblock?", antwort: 104, einheit: "Tasten" },
  { id: "q31", frage: "Wie viele Liter fasst eine Badewanne?", antwort: 150, einheit: "Liter" },
  { id: "q32", frage: "Wie viele Gramm hat ein halbes Kilo?", antwort: 500, einheit: "Gramm" },
  { id: "q33", frage: "Wie viele Meter hat ein Kilometer?", antwort: 1000, einheit: "Meter" },
  { id: "q34", frage: "Wie viele Milliliter hat ein Liter?", antwort: 1000, einheit: "Milliliter" },
  { id: "q35", frage: "Wie viele Zentimeter hat ein Meter?", antwort: 100, einheit: "Zentimeter" },
  { id: "q36", frage: "Wie viele Sekunden hat eine Minute?", antwort: 60, einheit: "Sekunden" },
  { id: "q37", frage: "Wie viele Minuten hat eine Stunde?", antwort: 60, einheit: "Minuten" },
  { id: "q38", frage: "Wie viele Stunden hat ein Tag?", antwort: 24, einheit: "Stunden" },
  { id: "q39", frage: "Wie viele Tage hat ein Jahr ohne Schaltjahr?", antwort: 365, einheit: "Tage" },
  { id: "q40", frage: "Wie viele Wochen hat ein Jahr?", antwort: 52, einheit: "Wochen" },
  { id: "q41", frage: "Wie viele Monate hat ein Jahr?", antwort: 12, einheit: "Monate" },
  { id: "q42", frage: "Wie viele Spieler hat eine Volleyballmannschaft auf dem Feld?", antwort: 6, einheit: "Spieler" },
  { id: "q43", frage: "Wie viele Spieler hat eine Basketballmannschaft auf dem Feld?", antwort: 5, einheit: "Spieler" },
  { id: "q44", frage: "Wie viele Spieler hat eine Handballmannschaft auf dem Feld?", antwort: 7, einheit: "Spieler" },
  { id: "q45", frage: "Wie viele Löcher hat ein Golfplatz?", antwort: 18, einheit: "Löcher" },
  { id: "q46", frage: "Wie viele Ringe hat das Olympische Symbol?", antwort: 5, einheit: "Ringe" },
  { id: "q47", frage: "Wie viele Streifen hat die deutsche Flagge?", antwort: 3, einheit: "Streifen" },
  { id: "q48", frage: "Wie viele Buchstaben hat das Alphabet ohne Umlaute?", antwort: 26, einheit: "Buchstaben" },
  { id: "q49", frage: "Wie viele Kontinente gibt es?", antwort: 7, einheit: "Kontinente" },
  { id: "q50", frage: "Wie viele Ozeane gibt es?", antwort: 5, einheit: "Ozeane" },
  { id: "q51", frage: "Wie viele Bundesstaaten hat die USA?", antwort: 50, einheit: "Bundesstaaten" },
  { id: "q52", frage: "Wie viele Kantone hat die Schweiz?", antwort: 26, einheit: "Kantone" },
  { id: "q53", frage: "Wie viele Bundesländer hat Österreich?", antwort: 9, einheit: "Bundesländer" },
  { id: "q54", frage: "Wie viele Mitgliedstaaten hat die Europäische Union?", antwort: 27, einheit: "Staaten" },
  { id: "q55", frage: "Wie viele Minuten dauert ein reguläres Fußballspiel?", antwort: 90, einheit: "Minuten" },
  { id: "q56", frage: "Wie viele Liter Bier sind in einem Kasten mit 20 Flaschen?", antwort: 10, einheit: "Liter" },
  { id: "q57", frage: "Wie viele Eier sind ein Dutzend?", antwort: 12, einheit: "Eier" },
  { id: "q58", frage: "Wie viele Gramm sind ein Kilogramm?", antwort: 1000, einheit: "Gramm" },
  { id: "q59", frage: "Wie viele Zentimeter sind ein Zoll?", antwort: 2.54, einheit: "Zentimeter" },
  { id: "q60", frage: "Wie viele Grad Celsius hat die normale Körpertemperatur?", antwort: 37, einheit: "Grad" },
  { id: "q61", frage: "Wie viele Knochen hat ein Neugeborenes etwa?", antwort: 300, einheit: "Knochen" },
  { id: "q62", frage: "Wie viele Liter Wasser verbraucht eine Person in Deutschland täglich?", antwort: 120, einheit: "Liter" },
  { id: "q63", frage: "Wie viele Liter Kraftstoff fasst ein typischer PKW-Tank?", antwort: 50, einheit: "Liter" },
  { id: "q64", frage: "Wie viele Meter ist ein Fußballtor breit?", antwort: 7.32, einheit: "Meter" },
  { id: "q65", frage: "Wie viele Meter ist ein Tennisplatz lang?", antwort: 23.77, einheit: "Meter" },
  { id: "q66", frage: "Wie viele Spieler stehen beim Eishockey auf dem Eis?", antwort: 6, einheit: "Spieler" },
  { id: "q67", frage: "Wie viele Kilometer sind 10.000 Schritte etwa?", antwort: 7, einheit: "Kilometer" },
  { id: "q68", frage: "Wie viele Liter fasst eine Maß Bier?", antwort: 1, einheit: "Liter" },
  { id: "q69", frage: "Wie viele Gramm wiegt ein Hühnerei etwa?", antwort: 60, einheit: "Gramm" },
  { id: "q70", frage: "Wie viele Liter Milch gibt eine Ziege am Tag etwa?", antwort: 3, einheit: "Liter" },
  { id: "q71", frage: "Wie tief ist der Bodensee an seiner tiefsten Stelle?", antwort: 254, einheit: "Meter" },
  { id: "q72", frage: "Wie lang ist die Donau?", antwort: 2850, einheit: "Kilometer" },
  { id: "q73", frage: "Wie lang ist die Elbe?", antwort: 1094, einheit: "Kilometer" },
  { id: "q74", frage: "Wie lang ist die Weser?", antwort: 452, einheit: "Kilometer" },
  { id: "q75", frage: "Wie lang ist die Mosel?", antwort: 544, einheit: "Kilometer" },
  { id: "q76", frage: "Wie hoch sind die Türme des Kölner Doms?", antwort: 157, einheit: "Meter" },
  { id: "q77", frage: "Wie hoch ist der Berliner Fernsehturm?", antwort: 368, einheit: "Meter" },
  { id: "q78", frage: "Wie viele Zuschauer fasste das Kolosseum etwa?", antwort: 50000, einheit: "Menschen" },
  { id: "q79", frage: "Wie lang ist die Chinesische Mauer insgesamt etwa?", antwort: 21196, einheit: "Kilometer" },
  { id: "q80", frage: "Wie viele Liter fasst ein Becken mit 8 mal 4 Metern und 1,5 Metern Tiefe?", antwort: 48000, einheit: "Liter" },
];

export const KATEGORIEN: readonly Kategorie[] = [
  { id: "k01", kategorie: "Tiere", buchstabe: "S", antworten: ["Schwein", "Schaf", "Schlange", "Schnecke", "Storch", "Seepferdchen", "Spatz", "Salamander"] },
  { id: "k02", kategorie: "Obst", buchstabe: "B", antworten: ["Banane", "Birne", "Brombeere", "Blaubeere", "Blutorange", "Boskopapfel", "Bergamotte", "Buchsbaumfrucht"] },
  { id: "k03", kategorie: "Deutsche Städte", buchstabe: "M", antworten: ["München", "Münster", "Magdeburg", "Mainz", "Mannheim", "Marburg", "Meißen", "Minden"] },
  { id: "k04", kategorie: "Berufe", buchstabe: "L", antworten: ["Lehrer", "Landwirt", "Lokführer", "Lektor", "Logopäde", "Lackierer", "Landschaftsgärtner", "Lagerist"] },
  { id: "k05", kategorie: "Küchengegenstände", buchstabe: "T", antworten: ["Teller", "Topf", "Tasse", "Toaster", "Tablett", "Teekanne", "Thermometer", "Tuch"] },
  { id: "k06", kategorie: "Länder", buchstabe: "S", antworten: ["Spanien", "Schweden", "Schweiz", "Slowenien", "Slowakei", "Südafrika", "Syrien", "Senegal"] },
  { id: "k07", kategorie: "Kleidungsstücke", buchstabe: "H", antworten: ["Hose", "Hemd", "Hut", "Hoodie", "Handschuh", "Hausschuh", "Halstuch", "Haube"] },
  { id: "k08", kategorie: "Sportarten", buchstabe: "R", antworten: ["Radfahren", "Reiten", "Rudern", "Ringen", "Rugby", "Rodeln", "Rollschuhlaufen", "Rasenball"] },
  { id: "k09", kategorie: "Pflanzen", buchstabe: "R", antworten: ["Rose", "Rasen", "Reis", "Rosmarin", "Radieschen", "Raps", "Rhododendron", "Ringelblume"] },
  { id: "k10", kategorie: "Getränke", buchstabe: "K", antworten: ["Kaffee", "Kakao", "Kräutertee", "Kirschsaft", "Kombucha", "Karottensaft", "Korn", "Kefir"] },
  { id: "k11", kategorie: "Vornamen", buchstabe: "A", antworten: ["Anna", "Anton", "Andreas", "Alex", "Amelie", "Ariane", "Anke", "Arne"] },
  { id: "k12", kategorie: "Länder", buchstabe: "I", antworten: ["Italien", "Indien", "Indonesien", "Irland", "Island", "Iran", "Irak", "Israel"] },
  { id: "k13", kategorie: "Fahrzeuge", buchstabe: "R", antworten: ["Roller", "Rad", "Rennwagen", "Rettungswagen", "Ruderboot", "Raupenfahrzeug", "Rikscha", "Reisebus"] },
  { id: "k14", kategorie: "Farben", buchstabe: "G", antworten: ["Gelb", "Grün", "Grau", "Gold", "Granatrot", "Graugrün", "Goldgelb", "Grasgrün"] },
  { id: "k15", kategorie: "Haushaltsgegenstände", buchstabe: "B", antworten: ["Besen", "Bett", "Buch", "Bilderrahmen", "Badematte", "Backform", "Bügeleisen", "Brotdose"] },
  { id: "k16", kategorie: "Musikinstrumente", buchstabe: "K", antworten: ["Klavier", "Keyboard", "Klarinette", "Kontrabass", "Kesselpauke", "Kastagnette", "Koto", "Kornett"] },
  { id: "k17", kategorie: "Körperteile", buchstabe: "Z", antworten: ["Zeh", "Zunge", "Zahn", "Zeigefinger", "Zwerchfell", "Zahnfleisch", "Zehennagel", "Zäpfchen"] },
  { id: "k18", kategorie: "Lebensmittel", buchstabe: "K", antworten: ["Kuchen", "Käse", "Kartoffel", "Keks", "Kürbis", "Kohl", "Kichererbse", "Kiwi"] },
  { id: "k19", kategorie: "Berufe", buchstabe: "S", antworten: ["Schreiner", "Schneider", "Schauspieler", "Sanitäter", "Softwareentwickler", "Sekretär", "Sportlehrer", "Steuerberater"] },
  { id: "k20", kategorie: "Tiere", buchstabe: "F", antworten: ["Fuchs", "Frosch", "Fledermaus", "Faultier", "Flamingo", "Forelle", "Falke", "Fisch"] },
  { id: "k21", kategorie: "Reiseziele", buchstabe: "B", antworten: ["Berlin", "Barcelona", "Bern", "Bremen", "Budapest", "Brüssel", "Bangkok", "Boston"] },
  { id: "k22", kategorie: "Garten", buchstabe: "G", antworten: ["Gießkanne", "Gartenhaus", "Grill", "Gemüsebeet", "Gartenzwerg", "Gartenschlauch", "Gartenschere", "Grassamen"] },
  { id: "k23", kategorie: "Spiele", buchstabe: "M", antworten: ["Monopoly", "Mikado", "Memory", "Murmelspiel", "Mühle", "Mastermind", "Malefiz", "Mancala"] },
  { id: "k24", kategorie: "Tätigkeiten", buchstabe: "S", antworten: ["Schwimmen", "Schlafen", "Schreiben", "Singen", "Spielen", "Springen", "Sprechen", "Suchen"] },
  { id: "k25", kategorie: "Marken", buchstabe: "N", antworten: ["Nike", "Nintendo", "Netflix", "Nespresso", "Nivea", "Nutella", "Nokia", "Nerf"] },
  { id: "k26", kategorie: "Getränke", buchstabe: "S", antworten: ["Saft", "Sekt", "Smoothie", "Sprudel", "Sirup", "Selter", "Selters", "Sherry"] },
  { id: "k27", kategorie: "Möbel", buchstabe: "S", antworten: ["Sofa", "Schrank", "Sessel", "Schreibtisch", "Sideboard", "Stuhl", "Schaukelstuhl", "Spiegel"] },
  { id: "k28", kategorie: "Blumen", buchstabe: "S", antworten: ["Sonnenblume", "Schneeglöckchen", "Stiefmütterchen", "Sternblume", "Stockrose", "Schwertlilie", "Strohblume", "Sauerklee"] },
  { id: "k29", kategorie: "Tiere", buchstabe: "K", antworten: ["Katze", "Kuh", "Kamel", "Krokodil", "Känguru", "Kaninchen", "Karpfen", "Kolibri"] },
  { id: "k30", kategorie: "Obst", buchstabe: "K", antworten: ["Kiwi", "Kirsche", "Kokosnuss", "Kumquat", "Kaki", "Kastanie", "Kirschpflaume", "Kiwano"] },
  { id: "k31", kategorie: "Gemüse", buchstabe: "K", antworten: ["Kartoffel", "Kohl", "Kürbis", "Karotte", "Kichererbse", "Kopfsalat", "Knoblauch", "Kohlrabi"] },
  { id: "k32", kategorie: "Deutsche Städte", buchstabe: "D", antworten: ["Dresden", "Dortmund", "Düsseldorf", "Darmstadt", "Duisburg", "Deggendorf", "Dessau", "Detmold"] },
  { id: "k33", kategorie: "Deutsche Städte", buchstabe: "H", antworten: ["Hamburg", "Hannover", "Heidelberg", "Halle", "Hagen", "Hamm", "Hildesheim", "Hof"] },
  { id: "k34", kategorie: "Deutsche Städte", buchstabe: "W", antworten: ["Wiesbaden", "Wuppertal", "Würzburg", "Wolfsburg", "Weimar", "Wismar", "Witten", "Worms"] },
  { id: "k35", kategorie: "Länder", buchstabe: "B", antworten: ["Belgien", "Brasilien", "Bulgarien", "Bolivien", "Botswana", "Bahrain", "Bangladesch", "Belarus"] },
  { id: "k36", kategorie: "Länder", buchstabe: "T", antworten: ["Thailand", "Türkei", "Tansania", "Tunesien", "Tonga", "Togo", "Tschechien", "Taiwan"] },
  { id: "k37", kategorie: "Tiere", buchstabe: "E", antworten: ["Elefant", "Esel", "Eichhörnchen", "Eule", "Ente", "Eidechse", "Elch", "Erdmännchen"] },
  { id: "k38", kategorie: "Länder", buchstabe: "K", antworten: ["Kanada", "Kroatien", "Kenia", "Kuba", "Katar", "Kasachstan", "Kirgisistan", "Kambodscha"] },
  { id: "k39", kategorie: "Länder", buchstabe: "M", antworten: ["Mexiko", "Marokko", "Malta", "Mongolei", "Moldau", "Mosambik", "Malediven", "Madagaskar"] },
  { id: "k40", kategorie: "Länder", buchstabe: "P", antworten: ["Portugal", "Polen", "Peru", "Pakistan", "Paraguay", "Panama", "Philippinen", "Palau"] },
  { id: "k41", kategorie: "Berufe", buchstabe: "B", antworten: ["Bäcker", "Bäckerin", "Bauarbeiter", "Busfahrer", "Buchhalter", "Biologe", "Barkeeper", "Bergführer"] },
  { id: "k42", kategorie: "Berufe", buchstabe: "D", antworten: ["Dachdecker", "Dolmetscher", "Diätassistent", "Drucker", "Drechsler", "Dozent", "Detektiv", "Designer"] },
  { id: "k43", kategorie: "Berufe", buchstabe: "F", antworten: ["Friseur", "Fahrer", "Förster", "Fleischer", "Fotograf", "Feuerwehrmann", "Fachinformatiker", "Fluglotse"] },
  { id: "k44", kategorie: "Berufe", buchstabe: "G", antworten: ["Gärtner", "Glaser", "Gerichtsvollzieher", "Goldschmied", "Grafiker", "Gebäudereiniger", "Gynäkologe", "Geologe"] },
  { id: "k45", kategorie: "Berufe", buchstabe: "H", antworten: ["Hausarzt", "Hebamme", "Hörgeräteakustiker", "Hotelfachmann", "Handwerker", "Hafenarbeiter", "Händler", "Historiker"] },
  { id: "k46", kategorie: "Berufe", buchstabe: "M", antworten: ["Maurer", "Mechaniker", "Maler", "Musiker", "Metzger", "Maskenbildner", "Meteorologe", "Matrose"] },
  { id: "k47", kategorie: "Berufe", buchstabe: "R", antworten: ["Richter", "Rechtsanwalt", "Radiologe", "Redakteur", "Rezeptionist", "Reinigungskraft", "Rettungssanitäter", "Raumausstatter"] },
  { id: "k48", kategorie: "Berufe", buchstabe: "T", antworten: ["Tischler", "Tierarzt", "Techniker", "Trainer", "Therapeut", "Taxifahrer", "Tänzer", "Tontechniker"] },
  { id: "k49", kategorie: "Werkzeuge", buchstabe: "S", antworten: ["Schraubenzieher", "Säge", "Schaufel", "Schere", "Schleifmaschine", "Schraubenschlüssel", "Senkblei", "Spachtel"] },
  { id: "k50", kategorie: "Werkzeuge", buchstabe: "H", antworten: ["Hammer", "Hobel", "Harke", "Handbohrer", "Heißklebepistole", "Hacke", "Handsäge", "Häcksler"] },
  { id: "k51", kategorie: "Werkzeuge", buchstabe: "B", antworten: ["Bohrmaschine", "Beitel", "Bügelsäge", "Brecheisen", "Bürste", "Bandmaß", "Benzinrasenmäher", "Bohrer"] },
  { id: "k52", kategorie: "Kleidung", buchstabe: "S", antworten: ["Socke", "Schuh", "Stiefel", "Schal", "Sommerkleid", "Sakko", "Strickjacke", "Sandale"] },
  { id: "k53", kategorie: "Kleidung", buchstabe: "K", antworten: ["Kleid", "Kappe", "Kapuze", "Krawatte", "Kittel", "Kleiderbügel", "Kimono", "Kniestrumpf"] },
  { id: "k54", kategorie: "Kleidung", buchstabe: "J", antworten: ["Jacke", "Jeans", "Jogginghose", "Janker", "Jeansjacke", "Jogginganzug", "Joppe", "Jersey"] },
  { id: "k55", kategorie: "Kleidung", buchstabe: "M", antworten: ["Mantel", "Mütze", "Mieder", "Mokassin", "Morgenmantel", "Mokassins", "Messeanzug", "Minirock"] },
  { id: "k56", kategorie: "Lebensmittel", buchstabe: "S", antworten: ["Salat", "Suppe", "Schnitzel", "Spaghetti", "Salami", "Senf", "Sahne", "Schokolade"] },
  { id: "k57", kategorie: "Lebensmittel", buchstabe: "T", antworten: ["Tomate", "Toast", "Tee", "Tofu", "Traube", "Torte", "Thunfisch", "Tzatziki"] },
  { id: "k58", kategorie: "Lebensmittel", buchstabe: "B", antworten: ["Brot", "Butter", "Banane", "Bohnen", "Birne", "Blumenkohl", "Bratwurst", "Brötchen"] },
  { id: "k59", kategorie: "Lebensmittel", buchstabe: "G", antworten: ["Gurke", "Gemüse", "Grieß", "Gulasch", "Grütze", "Gewürz", "Grapefruit", "Gouda"] },
  { id: "k60", kategorie: "Lebensmittel", buchstabe: "M", antworten: ["Milch", "Mehl", "Müsli", "Margarine", "Möhre", "Mandel", "Marmelade", "Mozzarella"] },
  { id: "k61", kategorie: "Tiere", buchstabe: "H", antworten: ["Hund", "Huhn", "Hase", "Hirsch", "Hamster", "Hai", "Hornisse", "Hengst"] },
  { id: "k62", kategorie: "Tiere", buchstabe: "M", antworten: ["Maus", "Marder", "Möwe", "Mücke", "Muschel", "Murmeltier", "Maultier", "Marienkäfer"] },
  { id: "k63", kategorie: "Tiere", buchstabe: "P", antworten: ["Pferd", "Panda", "Pinguin", "Papagei", "Pute", "Pfau", "Puma", "Pavian"] },
  { id: "k64", kategorie: "Tiere", buchstabe: "R", antworten: ["Rind", "Reh", "Ratte", "Robbe", "Rabe", "Regenwurm", "Rentier", "Rochen"] },
  { id: "k65", kategorie: "Tiere", buchstabe: "W", antworten: ["Wolf", "Wal", "Wespe", "Wiesel", "Wiedehopf", "Wildschwein", "Waran", "Wombat"] },
  { id: "k66", kategorie: "Sportarten", buchstabe: "B", antworten: ["Basketball", "Boxen", "Badminton", "Bergsteigen", "Baseball", "Bogenschießen", "Ballett", "Bobfahren"] },
  { id: "k67", kategorie: "Sportarten", buchstabe: "F", antworten: ["Fußball", "Fechten", "Feldhockey", "Fünfkampf", "Fallschirmspringen", "Fitness", "Freiwasserschwimmen", "Fahrradsport"] },
  { id: "k68", kategorie: "Sportarten", buchstabe: "H", antworten: ["Handball", "Hockey", "Hürdenlauf", "Hochsprung", "Halfpipe", "Hanteltraining", "Hippodrom", "Hundesport"] },
  { id: "k69", kategorie: "Sportarten", buchstabe: "K", antworten: ["Karate", "Klettern", "Kegeln", "Kraulen", "Kanusport", "Kugelstoßen", "Kunstturnen", "Kickboxen"] },
  { id: "k70", kategorie: "Sportarten", buchstabe: "S", antworten: ["Schwimmen", "Segeln", "Skifahren", "Skispringen", "Schießen", "Surfen", "Segelfliegen", "Squash"] },
  { id: "k71", kategorie: "Musikinstrumente", buchstabe: "G", antworten: ["Gitarre", "Geige", "Gong", "Glocke", "Glockenspiel", "Gambe", "Gemshorn", "Gitarrenlaute"] },
  { id: "k72", kategorie: "Musikinstrumente", buchstabe: "H", antworten: ["Harfe", "Horn", "Harmonium", "Hackbrett", "Hirtenflöte", "Hardingfele", "Handtrommel", "Hümmelchen"] },
  { id: "k73", kategorie: "Musikinstrumente", buchstabe: "T", antworten: ["Trompete", "Trommel", "Tuba", "Tamburin", "Triangel", "Tenorhorn", "Tasteninstrument", "Trommelrassel"] },
  { id: "k74", kategorie: "Musikinstrumente", buchstabe: "O", antworten: ["Orgel", "Oboe", "Oud", "Okarina", "Orchesterhorn", "Obertonflöte", "Oktobass", "Orgelpfeife"] },
  { id: "k75", kategorie: "Vornamen", buchstabe: "M", antworten: ["Maria", "Max", "Mia", "Michael", "Marie", "Moritz", "Magdalena", "Matthias"] },
  { id: "k76", kategorie: "Vornamen", buchstabe: "S", antworten: ["Sarah", "Simon", "Sofia", "Stefan", "Sabine", "Sebastian", "Sven", "Susanne"] },
  { id: "k77", kategorie: "Vornamen", buchstabe: "L", antworten: ["Lena", "Lukas", "Laura", "Leon", "Lisa", "Ludwig", "Leonie", "Lorenz"] },
  { id: "k78", kategorie: "Vornamen", buchstabe: "E", antworten: ["Emma", "Emil", "Elena", "Erik", "Eva", "Elias", "Elisabeth", "Ernst"] },
  { id: "k79", kategorie: "Dinge im Bad", buchstabe: "S", antworten: ["Seife", "Shampoo", "Spiegel", "Schwamm", "Seifenschale", "Seifenspender", "Sonnencreme", "Schaumbad"] },
  { id: "k80", kategorie: "Dinge im Bad", buchstabe: "B", antworten: ["Bürste", "Badetuch", "Bademantel", "Badezusatz", "Becher", "Bimsstein", "Badekappe", "Badematte"] },
];

export const GLUECK_PECH: readonly GlueckPechEintrag[] = [
  { id: "TAUSCH_MIT_LETZTEM", text: "Tausche fast mit dem Letzten." },
  { id: "BONUSWURF", text: "Noch ein Wurf, sofort." },
  { id: "KOPFGELD_PLUS", text: "Das Kopfgeld steigt um eins." },
  { id: "CHIP_SEGEN", text: "Der Tresor gibt einen Chip." },
  { id: "KARTEN_FUND", text: "Eine Karte für dich." },
  { id: "KURZER_RUECKZUG", text: "Zwei Felder zurück, nichts weiter." },
  { id: "ALLE_VOR", text: "Alle rücken ein Feld vor." },
  { id: "STEUERABGABE", text: "Wer vorn liegt, zahlt einen Chip." },
  { id: "LETZTER_ZIEHT", text: "Der Letzte zieht eine Karte." },
  { id: "DOPPELTER_BANKGEWINN", text: "Nächster Bankgewinn zählt doppelt." },
  { id: "TAUSCH_MIT_FUEHRENDEM", text: "Tausche Plätze mit dem Führenden." },
  { id: "STILLE_STUNDE", text: "Keine Sabotage in der nächsten Runde." },
  { id: "FRISCHER_WURF", text: "Fessel fällt, Würfel frei." },
  { id: "KARTEN_TEILUNG", text: "Alle ziehen eine Karte." },
  { id: "ARMER_FUEHRER", text: "Der Führende verliert ein Feld." },
];

export const SYNDIKAT: readonly SyndikatEintrag[] = [
  { id: "OFFENE_KASSE", text: "Offene Kasse: Alle erhalten einen Chip." },
  { id: "STURM", text: "Sturm über dem Ring: Alle rücken ein Feld vor." },
  { id: "ZOLLRUNDE", text: "Zollrunde: Wer drei Chips hat, gibt einen ab." },
  { id: "KOPFGELD_FIEBER", text: "Kopfgeld-Fieber: Der Führende wird sofort geprüft." },
  { id: "SABOTAGE_MARKT", text: "Sabotage-Markt: Alle ziehen geheim eine Karte." },
  { id: "RUECKSCHLAG", text: "Rückschlag: Alle gehen ein Feld zurück." },
  { id: "DOPPELTE_CHANCE", text: "Doppelte Chance: Der nächste Bankgewinn zählt mehr." },
  { id: "RUHIGE_HAND", text: "Ruhige Hand: Fesseln und Blindheit enden." },
];

const UMLAUTE: Record<string, string> = { Ä: "AE", Ö: "OE", Ü: "UE", ß: "SS" };

/** Normalisiert ein Wort für den serverseitigen Vergleich. */
export function normiereWort(text: string): string {
  return String(text ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase()
    .replace(/[ÄÖÜß]/g, (buchstabe) => UMLAUTE[buchstabe] ?? buchstabe);
}

export function istGueltigesWort(kategorieId: string, text: string): boolean {
  const eintrag = KATEGORIEN.find((k) => k.id === kategorieId);
  if (!eintrag) return false;
  const roh = String(text ?? "").trim();
  if (!roh || roh.includes(" ") || roh.includes("-") || roh.length > 40) return false;
  const normal = normiereWort(roh);
  if (normal[0] !== normiereWort(eintrag.buchstabe)[0]) return false;
  return eintrag.antworten.some((antwort) => normiereWort(antwort) === normal);
}

export function zufallsFrage(rng: () => number): Schaetzfrage {
  return SCHAETZFRAGEN[Math.floor(rng() * SCHAETZFRAGEN.length) % SCHAETZFRAGEN.length]!;
}

export function zufallsKategorie(rng: () => number): Kategorie {
  return KATEGORIEN[Math.floor(rng() * KATEGORIEN.length) % KATEGORIEN.length]!;
}
