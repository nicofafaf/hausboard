import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvEssenStart, { type EssenKarte } from "@/components/tv/TvEssenStart";
import { addDays, diffDays, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen am TV · HausBoard" };

const KURZ: Record<string, string> = { alltag: "Alltag", feierabend: "Feierabend", festtag: "Festtag" };

export default async function EssenTvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const shelf = await loadShelf(weekKey);
  const daysToNextBox = Math.max(1, diffDays(day, addDays(startOfIsoWeek(day), 7)));

  const status =
    shelf.weekCards.length > 0
      ? `Diese Woche ${shelf.weekCards.length} ${shelf.weekCards.length === 1 ? "Gericht" : "Gerichte"} aufgedeckt.`
      : shelf.freeSlots === 0
        ? "Diese Woche ist voll."
        : `Noch ${shelf.freeSlots} Züge für diese Woche.`;
  const feld =
    daysToNextBox === 1 ? "Nächste Kiste in 1 Tag" : `Nächste Kiste in ${daysToNextBox} Tagen`;

  const karten: EssenKarte[] = [
    ...shelf.boxes.map(({ box, open, revealed, draws }) => ({
      slug: box.id,
      titel: KURZ[box.id] ?? box.label,
      text: open
        ? `${revealed} von ${draws}`
        : shelf.freeSlots === 0
          ? "Woche voll"
          : box.price === 0
            ? "Gratis"
            : `${box.price} Taler`,
      href: `/tv/essen/${box.id}`,
      art: `/art/keyart/start/essen/${box.id}.jpg`,
    })),
    {
      slug: "sammlung",
      titel: "Sammlung",
      text: "Alle Gerichte",
      href: "/tv/essen/sammlung",
      art: "/art/keyart/start/essen/sammlung.jpg",
    },
    {
      slug: "duell",
      titel: "Koch-Duell",
      text: "Zwei Gerichte",
      href: "/tv/essen/duell",
      art: "/art/keyart/start/essen/duell.jpg",
    },
  ];

  return (
    <>
      <TvPagePresence stage="essen" title="Essen" hint="Kisten und Gerichte" />
      <TvEssenStart titel="Essen" status={status} feld={feld} karten={karten} />
    </>
  );
}
