/**
 * Kurze Namen für die 44 Aufgaben am Handy.
 *
 * Die Liste ist fest: dieselbe Aufgabe hat überall denselben kurzen Namen,
 * unabhängig vom Browser. Auf dem Handy (bis 700 px) zeigt die Zeile diesen
 * Namen in höchstens zwei Zeilen; der volle Titel steht im Detail.
 */

export const SHORT_TITLES: Record<string, string> = {
  "b-muelleimer": "Mülleimer ausspülen",
  "b-pfand": "Altglas & Pfand wegbringen",
  "b-spinnenweben": "Spinnenweben & Fußleisten",
  "g-gaestezimmer": "Gästezimmer",
  "h-fenster": "Fenster & Türen putzen",
  "h-garten": "Terrasse & Garten",
  "h-heizkoerper": "Heizkörper abwischen",
  "h-kissen": "Kissen & Decken waschen",
  "h-sofa": "Sofa tiefenreinigen",
  "m-geraetepflege": "Gerätepflege",
  "m-kleinigkeiten": "Kaffeemaschine entkalken",
  "m-kueche-gross": "Kühlschrank & Backofen",
  "m-waschkueche": "Waschküche außen putzen",
  "o-gaestezimmer-bett": "Gästebett neu beziehen",
  "p-bad-sn-daily": "Bad: lüften & auswischen",
  "p-bad-sn-weekly": "Bad komplett",
  "p-bett-sn": "Bett neu beziehen",
  "p-flur-sn-daily": "Flur aufräumen",
  "p-flur-sn-weekly": "Flur: saugen & wischen",
  "p-lukas-ankleideraum": "Ankleideraum aufräumen",
  "p-lukas-bad-daily": "Bad: lüften & auswischen",
  "p-lukas-bad-weekly": "Bad komplett",
  "p-lukas-bett": "Bettwäsche beziehen",
  "p-lukas-daily": "Zimmer: Bett & Ordnung",
  "p-lukas-weekly": "Zimmer: putzen & wischen",
  "p-schlafzimmer-sn-daily": "Schlafzimmer: Bett & Ordnung",
  "p-schlafzimmer-sn-weekly": "Schlafzimmer: putzen",
  "q-bettwaesche": "Kissen & Decken waschen",
  "q-kueche-schraenke": "Schränke auswischen",
  "s-winterdienst": "Schnee schippen & streuen",
  "t-flur-daily": "Flur: Schuhe & Ordnung",
  "t-gaestewc-daily": "Gäste-WC: lüften & wischen",
  "t-kueche-daily": "Küche: Flächen & Müll",
  "t-treppenhaus-daily": "Treppenhaus freihalten",
  "t-wohnzimmer-daily": "Wohnzimmer aufräumen",
  "w-bad-ug": "Bad UG",
  "w-flur": "Flur & Treppenhaus",
  "w-gaestewc": "Gäste-WC komplett",
  "w-garten": "Garten & Stellplatz",
  "w-hobbyraum": "Hobbyraum",
  "w-kueche": "Küche komplett",
  "w-waschkueche": "Waschküche",
  "w-wohnzimmer": "Wohnzimmer komplett",
  "y-rauchmelder": "Rauchmelder testen",
};

/** Kurzer Name zur Aufgabe; ohne Eintrag bleibt der volle Titel. */
export function shortTitle(id: string, title: string): string {
  return SHORT_TITLES[id] ?? title;
}
