import type { StartHero } from "./start";

export interface StartBlock {
  id: "heute" | "haus" | "familie";
  title: string;
  /** Genau eine Zeile Zustand. */
  state: string;
  /** Genau eine Aktion. */
  actionLabel: string;
  href: string;
}

/**
 * Die drei Blöcke des Startbilds: Heute, Haus, Familie. Jeder Block trägt
 * genau eine Zustandszeile und genau einen Weg. Heute steht vorn und nennt
 * den wichtigsten Punkt in Klartext.
 */
export function buildStartBlocks({
  hero,
  openLabel,
  weekPoints,
  topName,
}: {
  hero: StartHero;
  openLabel: string;
  weekPoints: number;
  topName: string | null;
}): StartBlock[] {
  const familyState =
    weekPoints > 0
      ? `${topName ?? "Niemand"} vorn · ${weekPoints} ${
          weekPoints === 1 ? "Punkt" : "Punkte"
        } diese Woche`
      : "Noch keine Punkte diese Woche";

  return [
    {
      id: "heute",
      title: "Heute",
      state: `${hero.title} · ${hero.hint}`,
      actionLabel: "Dein Tag",
      href: "/tag",
    },
    {
      id: "haus",
      title: "Haus",
      state: openLabel,
      actionLabel: "Räume öffnen",
      href: "/haus",
    },
    {
      id: "familie",
      title: "Familie",
      state: familyState,
      actionLabel: "Woche öffnen",
      href: "/woche",
    },
  ];
}
