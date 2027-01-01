/**
 * W6 P12: Beispieldaten für den Demo-Raum. Rein statisch, ohne Datenbank,
 * ohne Netzzugriff. Ein Fremder kann so die App ansehen, ohne Familie.
 */

export interface DemoAufgabe {
  id: string;
  titel: string;
  raum: string;
  person: string;
  punkte: number;
}

export interface DemoPerson {
  id: string;
  name: string;
  geschafft: number;
  ziel: number;
}

export const DEMO_PERSONEN: readonly DemoPerson[] = [
  { id: "nico", name: "Nico", geschafft: 3, ziel: 5 },
  { id: "selina", name: "Selina", geschafft: 5, ziel: 5 },
  { id: "lukas", name: "Lukas", geschafft: 1, ziel: 5 },
];

export const DEMO_AUFGABEN: readonly DemoAufgabe[] = [
  { id: "bad", titel: "Bad wischen", raum: "Bad UG", person: "Nico", punkte: 20 },
  { id: "kueche", titel: "Küche aufräumen", raum: "Küche", person: "Selina", punkte: 15 },
  { id: "muell", titel: "Müll rausbringen", raum: "Flur", person: "Lukas", punkte: 10 },
  { id: "waesche", titel: "Waschmaschine leeren", raum: "Waschküche", person: "Nico", punkte: 10 },
  { id: "bett", titel: "Bett neu beziehen", raum: "Schlafzimmer", person: "Selina", punkte: 25 },
];

export const DEMO_EINKAUF: readonly { name: string; menge: string }[] = [
  { name: "Milch", menge: "2 l" },
  { name: "Brot", menge: "1 Laib" },
  { name: "Tomaten", menge: "500 g" },
  { name: "Spülmittel", menge: "1" },
];

export function demoFortschritt(person: Pick<DemoPerson, "geschafft" | "ziel">): number {
  if (person.ziel <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((person.geschafft / person.ziel) * 100)));
}

export function demoText(person: Pick<DemoPerson, "geschafft" | "ziel">): string {
  return `${person.geschafft} von ${person.ziel}`;
}
