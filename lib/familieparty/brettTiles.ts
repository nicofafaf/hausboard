/** Kacheln der Spiele-Seite `/familieparty/brett` – je Name, Zustand, Aktion. */

export interface BrettTile {
  id: "partie" | "uebung" | "sofort" | "wo";
  name: string;
  state: string;
  action: string;
  href?: string;
}

export function brettTiles(input: {
  running: { code: string; round: number; phase: string } | null;
  minigameCount: number;
}): BrettTile[] {
  const running = input.running;
  return [
    {
      id: "partie",
      name: "FamilieParty",
      state: running
        ? `${running.phase === "lobby" ? "Lobby" : `Runde ${Math.max(1, running.round)}`} · Code ${running.code}`
        : "Bereit · 2 bis 4 Spieler · 15 bis 120 Minuten",
      action: running ? "Weiter spielen" : "Partie starten",
      href: running ? `/spiele/familieparty/${running.code}` : "/familieparty#fp-start",
    },
    {
      id: "uebung",
      name: "Übungsrunde",
      state: `${input.minigameCount} Minispiele · 20 Minuten · ohne Einsatz`,
      action: "Übungsrunde starten",
    },
    {
      id: "sofort",
      name: "Sofortspiel",
      state: "Ein Minispiel · ohne Brett und ohne Taler",
      action: "Sofort spielen",
      href: "/familieparty/spiel/sofort",
    },
    {
      id: "wo",
      name: "Wo liegt was?",
      state: "Einzelspiel · ohne Raum und Code",
      action: "Wo liegt was spielen",
      href: "/wo-liegt-was",
    },
  ];
}
