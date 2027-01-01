/**
 * W6 P12: Beispieldaten für den Demo-Raum. Rein statisch, ohne Datenbank,
 * ohne Netzzugriff. Ein Fremder kann so die App ansehen, ohne Familie.
 * W8 P2: Räume und Einkauf tragen Übersetzungsschlüssel (lib/store/demoTexte.ts).
 */

export interface DemoAufgabe {
  id: string;
  raumKey: string;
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
  { id: "bad", raumKey: "bad", person: "Nico", punkte: 20 },
  { id: "kueche", raumKey: "kueche", person: "Selina", punkte: 15 },
  { id: "muell", raumKey: "flur", person: "Lukas", punkte: 10 },
  { id: "waesche", raumKey: "waschkueche", person: "Nico", punkte: 10 },
  { id: "bett", raumKey: "schlafzimmer", person: "Selina", punkte: 25 },
];

export const DEMO_EINKAUF: readonly { nameKey: string; menge: string }[] = [
  { nameKey: "einkaufMilch", menge: "2 l" },
  { nameKey: "einkaufBrot", menge: "1 Laib" },
  { nameKey: "einkaufTomaten", menge: "500 g" },
  { nameKey: "einkaufSpuelmittel", menge: "1" },
];

export function demoFortschritt(person: Pick<DemoPerson, "geschafft" | "ziel">): number {
  if (person.ziel <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((person.geschafft / person.ziel) * 100)));
}

export function demoText(person: Pick<DemoPerson, "geschafft" | "ziel">, von = "von"): string {
  return `${person.geschafft} ${von} ${person.ziel}`;
}
