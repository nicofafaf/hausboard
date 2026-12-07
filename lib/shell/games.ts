/**
 * Was der Bereich „Spiele" zeigt: der echte Katalog aus `GAMES`, der Weg in
 * den Partymodus, an den Kartentisch und in eine Solo-Runde. Keine Zahlen,
 * die nicht im Code stehen.
 */
import { GAME_IDS, GAMES, type GameId } from "../games/types";
import { SPIELABEND_DISCIPLINES } from "../games/spielabend/logic";
import { MAX_PLAYERS, ROUNDS, START_COINS } from "../party/game";
import {
  HAUSRALLYE_DEFAULT_SECONDS,
  HAUSRALLYE_ROUNDS,
} from "../games/hausrallye/stations";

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

/** Die Kartentische, die es wirklich gibt. */
export const CARD_TABLES = [
  { id: "schwimmen", label: "Schwimmen", href: "/karten" },
  { id: "poker", label: "Poker", href: "/poker" },
] as const;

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
        id === "spielabend"
          ? `Eröffnet den Abend: ${SPIELABEND_DISCIPLINES.length} Disziplinen, Handys treten mit dem Code bei.`
          : id === "familieparty"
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
      id: "welt",
      title: "Spielewelt",
      value: "2–8",
      unit: "Spieler",
      hint: "Heute Abend · 2–8 Spieler am TV",
      href: "/spiele/welt",
    },
    {
      id: "hausrallye",
      title: "Hausrallye",
      value: String(HAUSRALLYE_ROUNDS),
      unit: "Stationen",
      hint: `2–8 Spieler · ${HAUSRALLYE_DEFAULT_SECONDS} s pro Station`,
      href: "/spiele/hausrallye",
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
      id: "spielabend",
      title: "Spielabend",
      value: String(SPIELABEND_DISCIPLINES.length),
      unit: "Disziplinen",
      hint: "feste Folge bis zum Podest",
      href: "/spiele/spielabend",
    },
    {
      id: "party",
      title: "Partymodus",
      value: String(MAX_PLAYERS),
      unit: "Plätze",
      hint: `${ROUNDS} Runden · ${START_COINS} Münzen zum Start`,
      href: "/party",
    },
    {
      id: "karten",
      title: "Karten",
      value: String(CARD_TABLES.length),
      unit: "Tische",
      hint: CARD_TABLES.map((table) => table.label).join(" · "),
      href: "/karten",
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

/** Die Hauptaktion des Bereichs: den Spielabend wirklich eröffnen. */
export function eveningAction(): { label: string; hint: string; game: GameId } {
  return {
    label: "Spielabend eröffnen",
    hint: `${SPIELABEND_DISCIPLINES.length} Disziplinen · ohne Punkte für den Haushalt`,
    game: "spielabend",
  };
}
