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
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pack · TV · HausBoard" };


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

  const { s } = await serverS();
  const LEER = s("Für diese Woche ist kein Pack angelegt.");
  const dayKey = todayKey();
  const weekKey = weekKeyOf(dayKey);
  const kw = weekKey.split("-W")[1] ?? weekKey;
  const pack = await getActiveWeekPack(weekKey);

  if (!pack) {
    return (
      <>
        <TvPagePresence stage="essen" title={s("Pack")} hint={LEER} />
        <TvPackStart titel={s("Pack")} status={LEER} feld={s("Kein Pack")} karten={[]} leer={LEER} />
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
      titel: s(weekdayLong(date)),
      zustand: offen ? shortenDishName(card.recipe.name, 22) : s("Noch verdeckt"),
      href: `/tv/essen/${pack.boxId}`,
      tag: card.dayIndex,
    };
  });

  // Der Satz nennt, was zu packen ist (offene Karten) und für wann (KW, Tag).
  const status = pack.lockedAt
    ? s("Wochenpack KW {kw} ist festgelegt · {r} von {t} aufgedeckt.", { kw, r: revealed, t: total })
    : hidden === 0
      ? s("KW {kw} · alle {t} Tage aufgedeckt.", { kw, t: total })
      : s("Noch {h} verdeckt für KW {kw} · nächster Zug: {w}, {d}", { h: hidden, kw, w: s(weekdayLong(nextDate!)), d: shortDate(nextDate!) });
  // Das ruhige Feld zeigt die wichtigste Zahl: die noch verdeckten Karten.
  const feld = hidden === 0 ? s("Alle aufgedeckt") : s("{n} verdeckt", { n: hidden });

  return (
    <>
      <TvPagePresence stage="essen" title={s("Pack")} hint={status} />
      <TvPackStart titel={s("Pack")} status={status} feld={feld} karten={karten} leer={LEER} />
    </>
  );
}
