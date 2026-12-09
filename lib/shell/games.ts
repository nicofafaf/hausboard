/**
 * Was der Bereich „Spiele" zeigt: der echte Katalog aus `GAMES`, der Weg in
 * FamilieParty, die Spielewelt, Wo liegt was und eine Solo-Runde. Keine Zahlen,
 * die nicht im Code stehen.
 */
import { GAME_IDS, GAMES, type GameId } from "../games/types";

export interface GameLine {
  id: GameId;
  title: string;
  /** „ab 2 Spielern" / „2 bis 4 Spieler" – so, wie es im Katalog steht. */
  players: string;
  duration: string;
  /** Wie die Runde startet, in einem Satz. */
  start: string;
}

export interface GameCard {
  id: string;
  title: string;
  value: string;
  unit: string;
  hint: string;
  href: string;
}

/**
 * Jedes Spiel mit Namen, Spielerzahl, Dauer und dem echten Startweg:
 * eine Runde wird am TV eröffnet, die Handys treten mit dem Code bei.
 */
export function gameCatalog(): GameLine[] {
  return GAME_IDS.map((id) => {
    const meta = GAMES[id];
    return {
      id,
      title: meta.title,
      players: meta.players,
      duration: meta.duration,
      start:
        id === "familieparty"
          ? "Modus und Dauer am TV wählen, Handys treten mit dem Code bei."
          : "Runde am TV eröffnen, Handys treten mit dem Code bei.",
    };
  });
}

export function gameCards(): GameCard[] {
  return [
    {
      id: "katalog",
      title: "Spiele",
      value: String(GAME_IDS.length),
      unit: "Spiele",
      hint: "Runde starten oder mit Code beitreten",
      href: "/bereich/spiele",
    },
    {
      id: "familieparty",
      title: "FamilieParty",
      value: "20",
      unit: "Felder",
      hint: "2–4 Spieler · 5–20 Runden · Stadtkarte",
      href: "/familieparty",
    },
    {
      id: "welt",
      title: "Spielewelt",
      value: "2–8",
      unit: "Spieler",
      hint: "Heute Abend · 2–8 Spieler am TV",
      href: "/spiele/welt",
    },
    {
      id: "woliegtwas",
      title: "Wo liegt was?",
      value: "5",
      unit: "Orte",
      hint: "Einzelspiel am selben Gerät, ohne Punkte",
      href: "/wo-liegt-was",
    },
    {
      id: "solo",
      title: "Solo",
      value: "1",
      unit: "Spiel",
      hint: "Memory für zwischendurch, ohne Punkte",
      href: "/spiele/solo",
    },
  ];
}

/** Die Hauptaktion des Bereichs: die FamilieParty wirklich eröffnen. */
export function mainAction(): { label: string; hint: string; game: GameId } {
  return {
    label: "FamilieParty eröffnen",
    hint: "Modus und Dauer wählen · Stadtkarte, Schlüssel, Minispiele",
    game: "familieparty",
  };
}
