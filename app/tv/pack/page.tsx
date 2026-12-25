import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvPackStart, { type PackKarte } from "@/components/tv/TvPackStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { addDays, todayKey, weekKeyOf, type DayKey } from "@/lib/date";
import { weekdayLong } from "@/lib/muell/karte";
import { shortenDishName } from "@/lib/wochenpack/format";
import { getActiveWeekPack } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pack · TV · HausBoard" };

/** Der ruhige Satz, wenn für die Woche kein Pack angelegt ist. */
const LEER = "Für diese Woche ist kein Pack angelegt.";

function shortDate(key: DayKey): string {
  return `${key.slice(8, 10)}.${key.slice(5, 7)}.`;
}

/**
 * Pack am TV: eigenes Keyart, Kopf wie der Start, Status zu offenen Karten und
 * dem nächsten Tag, die sieben Tageskarten des Wochenpacks als Karten mit
 * Tageszeichen, Wochentag und Zustand (Gericht oder „Noch verdeckt“).
 * Grundlage ist das aktive Wochenpack (`getActiveWeekPack`); Enter öffnet die
 * Kiste unter `/tv/essen/<box>`, wo gezogen wird.
 */
export default async function TvPackPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const dayKey = todayKey();
  const weekKey = weekKeyOf(dayKey);
  const kw = weekKey.split("-W")[1] ?? weekKey;
  const pack = await getActiveWeekPack(weekKey);

  if (!pack) {
    return (
      <>
        <TvPagePresence stage="essen" title="Pack" hint={LEER} />
        <TvPackStart titel="Pack" status={LEER} feld="Kein Pack" karten={[]} leer={LEER} />
      </>
    );
  }

  const revealed = pack.revealedCount;
  const cards = [...pack.cards].sort(
    (a, b) => a.dayIndex - b.dayIndex || a.drawIndex - b.drawIndex,
  );
  const total = cards.length;
  const hiddenCards = cards
    .filter((card) => card.drawIndex >= revealed)
    .sort((a, b) => a.drawIndex - b.drawIndex);
  const hidden = hiddenCards.length;
  const nextDate = hiddenCards[0] ? addDays(pack.startsOn, hiddenCards[0].dayIndex) : null;

  const karten: PackKarte[] = cards.map((card) => {
    const date = addDays(pack.startsOn, card.dayIndex);
    const offen = card.drawIndex < revealed;
    return {
      slug: `tag-${card.dayIndex}`,
      titel: weekdayLong(date),
      zustand: offen ? shortenDishName(card.recipe.name, 22) : "Noch verdeckt",
      href: `/tv/essen/${pack.boxId}`,
      tag: card.dayIndex,
    };
  });

  // Der Satz nennt, was zu packen ist (offene Karten) und für wann (KW, Tag).
  const status = pack.lockedAt
    ? `Wochenpack KW ${kw} ist festgelegt · ${revealed} von ${total} aufgedeckt.`
    : hidden === 0
      ? `KW ${kw} · alle ${total} Tage aufgedeckt.`
      : `Noch ${hidden} verdeckt für KW ${kw} · nächster Zug: ${weekdayLong(nextDate!)}, ${shortDate(nextDate!)}`;
  // Das ruhige Feld zeigt die wichtigste Zahl: die noch verdeckten Karten.
  const feld = hidden === 0 ? "Alle aufgedeckt" : `${hidden} verdeckt`;

  return (
    <>
      <TvPagePresence stage="essen" title="Pack" hint={status} />
      <TvPackStart titel="Pack" status={status} feld={feld} karten={karten} leer={LEER} />
    </>
  );
}
