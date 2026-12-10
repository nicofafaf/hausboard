/**
 * Die Einkaufs-Bühne: die offene Liste in der Mitte, daneben die letzten
 * Einträge, das zuletzt Abgehakte und der Weg zum Hinzufügen. Reine Daten.
 */
import { formatDate, isDayKey, type DayKey } from "../date";
import type { ShoppingItemView } from "../haushalt/shopping";
import type { StageCard } from "./stage";

const IMAGE = {
  src: "/kulissen/kueche-abend.jpg",
  alt: "Küche am Abend mit warmem Licht",
};

function dayOf(iso: string | null | undefined): DayKey | null {
  if (!iso) return null;
  const day = iso.slice(0, 10);
  return isDayKey(day) ? day : null;
}

function countLabel(count: number): string {
  if (count === 0) return "Noch nichts drauf.";
  if (count === 1) return "1 Ding offen.";
  return `${count} Dinge offen.`;
}

export function shoppingStageCards(items: ShoppingItemView[]): StageCard[] {
  const open = items
    .filter((item) => !item.done)
    .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)));
  const urgent = open.filter((item) => item.priority).length;
  const done = items
    .filter((item) => item.done)
    .sort((left, right) => (right.completedAt ?? "").localeCompare(left.completedAt ?? ""));
  const creators = [...new Set(open.map((item) => item.createdByName).filter(Boolean))] as string[];

  const cards: StageCard[] = [
    {
      id: "shopping-main",
      title: "Einkaufsliste",
      shortTitle: "Einkauf",
      tagline: `${countLabel(open.length)}${urgent > 0 ? ` ${urgent} dringend.` : ""}`.trim(),
      meta:
        creators.length === 0
          ? "Kurz eintragen, fertig."
          : `von ${creators.slice(0, 2).join(", ")}${creators.length > 2 ? " …" : ""}`,
      image: IMAGE,
      href: "/einkauf",
      cta: "Liste öffnen",
      status: null,
    },
  ];

  const lastAdded = [...items].sort((left, right) =>
    (right.createdAt ?? "").localeCompare(left.createdAt ?? ""),
  )[0];
  if (lastAdded) {
    const day = dayOf(lastAdded.createdAt);
    cards.push({
      id: "shopping-last",
      title: lastAdded.name,
      shortTitle: lastAdded.name.slice(0, 14),
      tagline: "Zuletzt dazu",
      meta: `von ${lastAdded.createdByName ?? "jemand"}${day ? ` · ${formatDate(day)}` : ""}`,
      image: IMAGE,
      href: "/einkauf",
      cta: "Liste öffnen",
      status: null,
    });
  }

  const lastDone = done[0];
  if (lastDone) {
    const day = dayOf(lastDone.completedAt);
    cards.push({
      id: "shopping-done",
      title: lastDone.name,
      shortTitle: "Abgehakt",
      tagline: "Zuletzt abgehakt",
      meta: day ? formatDate(day) : "ohne Datum",
      image: IMAGE,
      href: "/einkauf",
      cta: "Liste öffnen",
      status: null,
    });
  }

  cards.push({
    id: "shopping-add",
    title: "Hinzufügen",
    shortTitle: "Dazu",
    tagline: "Kurz eintragen, fertig.",
    meta: "ohne Seitenwechsel",
    image: IMAGE,
    href: "/einkauf#shop-name",
    cta: "Eintragen",
    status: null,
  });

  cards.push({
    id: "shopping-list",
    title: "Alle Dinge",
    shortTitle: "Alle",
    tagline: done.length === 1 ? "1 erledigt" : `${done.length} erledigt`,
    meta: open.length === 1 ? "1 offen" : `${open.length} offen`,
    image: IMAGE,
    href: "/einkauf",
    cta: "Liste öffnen",
    status: null,
  });

  return cards;
}
