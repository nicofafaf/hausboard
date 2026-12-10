/**
 * Die Spiele-Bühne: fünf Karten mit echtem Bild, Ziel und Zustand.
 * Reine Daten und reine Funktionen – die Bühne selbst zeichnet nur.
 */
import { GAME_IDS, GAMES, type GameId } from "../games/types";

export interface StageImage {
  src: string;
  alt: string;
  srcSet?: string;
}

export interface StageCard {
  id: GameId;
  title: string;
  tagline: string;
  /** Spielerzahl und Dauer in einem Satz. */
  meta: string;
  image: StageImage;
  href: string;
  /** „Öffnen" oder „Weiter spielen". */
  cta: string;
  /** „Läuft · Runde 3", sonst null. */
  status: string | null;
}

/** Reihenfolge auf der Bühne: FamilieParty steht vorn, der Rest folgt. */
const ORDER: GameId[] = ["familieparty", "quiz", "reaktion", "werbinich", "woliegtwas"];

const HREF: Record<GameId, string> = {
  familieparty: "/familieparty",
  quiz: "/spiele/quiz",
  reaktion: "/spiele/reaktion",
  werbinich: "/spiele/werbinich",
  woliegtwas: "/spiele/woliegtwas",
};

/**
 * Zwei Spiele haben keinen Katalog-Umschlag. Sie bekommen ein Bild, das schon
 * im Repo liegt: das freigegebene Keyart und ein Foto vom Schlossplatz.
 */
const OWN_IMAGE: Partial<Record<GameId, StageImage>> = {
  familieparty: {
    src: "/assets/familieparty/keyart-mainmenu.jpg",
    alt: "Abendliche Stadtansicht mit Weinbergen, Fluss und Figuren auf dem Weg – Keyart zu FamilieParty",
  },
  woliegtwas: {
    src: "/images/wo-liegt-was/places/dach-stuttgart.jpg",
    alt: "Schlossplatz in Stuttgart am Abend, Blick über den Brunnen zur Kolonnade",
  },
};

export function stageCards(): StageCard[] {
  const ids = [...ORDER, ...GAME_IDS.filter((id) => !ORDER.includes(id))];
  return ids.map((id) => {
    const meta = GAMES[id];
    const image = OWN_IMAGE[id] ?? {
      src: meta.cover?.src ?? "",
      alt: meta.cover?.alt ?? meta.title,
      srcSet: meta.cover?.srcSet,
    };
    return {
      id,
      title: meta.title,
      tagline: meta.tagline,
      meta: `${meta.players} · ${meta.duration}`,
      image,
      href: HREF[id],
      cta: "Öffnen",
      status: null,
    };
  });
}

export interface RunningGame {
  code: string;
  game: GameId;
  round: number;
  totalRounds: number;
}

/**
 * Setzt den Zustand auf die Karte: läuft eine Partie, steht das dort und der
 * Knopf führt zurück in genau diesen Raum. Gäste treten mit dem Code bei.
 */
export function withRunning(
  cards: StageCard[],
  running: RunningGame[],
  options: { guest: boolean },
): StageCard[] {
  const byGame = new Map<GameId, RunningGame>();
  for (const room of running) {
    if (!byGame.has(room.game)) byGame.set(room.game, room);
  }
  return cards.map((card) => {
    const room = byGame.get(card.id);
    if (!room) return card;
    const round = Math.max(1, room.round);
    return {
      ...card,
      status: `Läuft · Runde ${round}`,
      cta: options.guest ? "Beitreten" : "Weiter spielen",
      href: options.guest ? "/spiele/beitreten" : `/spiele/${card.id}/${room.code}`,
    };
  });
}
