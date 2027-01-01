import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvEssenStart, { type EssenKarte } from "@/components/tv/TvEssenStart";
import { addDays, diffDays, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen am TV · HausBoard" };

const KURZ: Record<string, string> = { alltag: "Alltag", feierabend: "Feierabend", festtag: "Festtag" };

export default async function EssenTvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const shelf = await loadShelf(weekKey);
  const daysToNextBox = Math.max(1, diffDays(day, addDays(startOfIsoWeek(day), 7)));

  const status =
    shelf.weekCards.length > 0
      ? (shelf.weekCards.length === 1
          ? s("Diese Woche 1 Gericht aufgedeckt.")
          : s("Diese Woche {n} Gerichte aufgedeckt.", { n: shelf.weekCards.length }))
      : shelf.freeSlots === 0
        ? s("Diese Woche ist voll.")
        : s("Noch {n} Züge für diese Woche.", { n: shelf.freeSlots });
  const feld =
    daysToNextBox === 1 ? s("Nächste Kiste in 1 Tag") : s("Nächste Kiste in {n} Tagen", { n: daysToNextBox });

  const karten: EssenKarte[] = [
    ...shelf.boxes.map(({ box, open, revealed, draws }) => ({
      slug: box.id,
      titel: s(KURZ[box.id] ?? box.label),
      text: open
        ? `${revealed} von ${draws}`
        : shelf.freeSlots === 0
          ? s("Woche voll")
          : box.price === 0
            ? s("Gratis")
            : s("{n} Taler", { n: box.price }),
      href: `/tv/essen/${box.id}`,
      art: `/art/keyart/start/essen/${box.id}.jpg`,
    })),
    {
      slug: "sammlung",
      titel: s("Sammlung"),
      text: s("Alle Gerichte"),
      href: "/tv/essen/sammlung",
      art: "/art/keyart/start/essen/sammlung.jpg",
    },
    {
      slug: "duell",
      titel: s("Koch-Duell"),
      text: s("Zwei Gerichte"),
      href: "/tv/essen/duell",
      art: "/art/keyart/start/essen/duell.jpg",
    },
  ];

  return (
    <>
      <TvPagePresence stage="essen" title={s("Essen")} hint={s("Kisten und Gerichte")} />
      <TvEssenStart titel={s("Essen")} status={status} feld={feld} karten={karten} />
    </>
  );
}
