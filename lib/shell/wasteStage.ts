/**
 * Die Müll-Bühne: der nächste echte Termin in der Mitte, danach die folgenden
 * Termine und der Weg in den Abfallkalender. Reine Daten – nichts wird
 * geschätzt, kein Termin erfunden.
 */
import { formatLongDate, type DayKey } from "../date";
import { pickupWhen, type WastePickup, type WasteView } from "../haushalt/waste";
import type { StageCard } from "./stage";

const IMAGE = {
  src: "/kulissen/tonnen-nacht.jpg",
  alt: "Mülltonnen an der Straße in der Nacht",
};

const SHOP_IMAGE = {
  src: "/kulissen/kueche-abend.jpg",
  alt: "Küche am Abend mit warmem Licht",
};

function labels(pickups: WastePickup[]): string {
  return pickups.map((pickup) => pickup.label).join(" & ");
}

function shorts(pickups: WastePickup[]): string {
  return pickups.map((pickup) => pickup.short).join(" & ");
}

function mainCard(pickups: WastePickup[], today: DayKey): StageCard {
  const date = pickups[0].date;
  const days = pickups[0].daysUntil;
  const putOut = pickups.every((pickup) => Boolean(pickup.confirmation?.putOutAt));
  return {
    id: "waste-next",
    title: labels(pickups),
    shortTitle: shorts(pickups),
    tagline: pickupWhen(date, today),
    meta: `${formatLongDate(date)} · ${
      days <= 0 ? "an die Straße stellen" : "am Vorabend rausstellen"
    }`,
    image: IMAGE,
    href: "/muell",
    cta: putOut ? "Müllplan" : days <= 1 ? "Erledigt" : "Müllplan",
    status: putOut ? "Rausgestellt" : days === 0 ? "Heute" : days === 1 ? "Morgen" : null,
    shortStatus: putOut ? "Raus" : days === 0 ? "Heute" : days === 1 ? "Morgen" : undefined,
    tone: pickups[0].tone,
  };
}

export function wasteStageCards(
  view: WasteView,
  today: DayKey,
  openShopping: number,
): StageCard[] {
  const cards: StageCard[] = [];
  const next = view.nextPickups;

  if (next.length === 0) {
    cards.push({
      id: "waste-quiet",
      title: "Diese Woche nichts",
      shortTitle: "Nichts",
      tagline: "Kein Termin in den nächsten Tagen.",
      meta: "Der Plan ist leer oder noch nicht gepflegt.",
      image: IMAGE,
      href: "/muell",
      cta: "Abfallkalender",
      status: null,
    });
  } else {
    cards.push(mainCard(next, today));

    // Folgende Termine: je Tag eine Karte, ohne den Termin der Mitte.
    const byDate = new Map<DayKey, WastePickup[]>();
    for (const pickup of view.upcoming) {
      if (pickup.date <= next[0].date) continue;
      const list = byDate.get(pickup.date) ?? [];
      list.push(pickup);
      byDate.set(pickup.date, list);
    }
    for (const [date, pickups] of [...byDate.entries()]
      .sort((left, right) => left[0].localeCompare(right[0]))
      .slice(0, 3)) {
      cards.push({
        id: `waste-${date}`,
        title: labels(pickups),
        shortTitle: shorts(pickups),
        tagline: pickupWhen(date, today),
        meta: formatLongDate(date),
        image: IMAGE,
        href: "/muell",
        cta: "Müllplan",
        status: null,
        tone: pickups[0].tone,
      });
    }
  }

  cards.push({
    id: "waste-plan",
    title: "Abfallkalender",
    shortTitle: "Kalender",
    tagline: "Alle Termine, Tonnen und Ausnahmen.",
    meta: "Rhythmus ändern, Termin verschieben",
    image: IMAGE,
    href: "/muell",
    cta: "Plan öffnen",
    status: null,
  });

  // Ohne Termine bleibt die Bühne nicht leer: der Einkauf steht daneben.
  if (next.length === 0) {
    cards.push({
      id: "waste-shopping",
      title: "Einkauf",
      shortTitle: "Einkauf",
      tagline:
        openShopping === 0
          ? "Die Liste ist leer."
          : openShopping === 1
            ? "1 Ding offen."
            : `${openShopping} Dinge offen.`,
      meta: "Liste öffnen",
      image: SHOP_IMAGE,
      href: "/einkauf/buehne",
      cta: "Liste öffnen",
      status: null,
    });
  }

  return cards;
}
