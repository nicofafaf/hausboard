import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvMuellStart, { type MuellKarte } from "@/components/tv/TvMuellStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { diffDays, todayKey } from "@/lib/date";
import { loadMuellKarte } from "@/lib/muell/store";
import { muellKindsText, weekdayLong } from "@/lib/muell/karte";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Müllkarte · TV · HausBoard" };

/** Die vier Sorten, die die Müllkarte führt, in fester Reihenfolge mit eigenem Bild. */
const SORTEN = [
  { kind: "rest", titel: "Restmüll", art: "/art/keyart/start/muell/rest.jpg" },
  { kind: "gelb", titel: "Gelber Sack", art: "/art/keyart/start/muell/gelb.jpg" },
  { kind: "papier", titel: "Papier", art: "/art/keyart/start/muell/papier.jpg" },
  { kind: "bio", titel: "Bio", art: "/art/keyart/start/muell/bio.jpg" },
] as const;

/** Müll am TV: eigenes Keyart, Kopf wie der Start, die nächsten Abholungen je Sorte als Karten. */
export default async function TvMuellPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const dayKey = todayKey();
  const view = await loadMuellKarte(dayKey);
  const next = view.next;

  const karten: MuellKarte[] = SORTEN.map((sorte) => {
    const date = view.perKind.find((entry) => entry.info.kind === sorte.kind)?.next ?? null;
    if (!date) {
      return { slug: sorte.kind, titel: sorte.titel, wann: "Kein Termin", tage: null, href: "/tv/buehne", art: sorte.art };
    }
    const days = diffDays(dayKey, date);
    return {
      slug: sorte.kind,
      titel: sorte.titel,
      wann: weekdayLong(date),
      tage: days <= 0 ? "Heute" : days === 1 ? "Morgen" : `in ${days} Tagen`,
      href: "/tv/buehne",
      art: sorte.art,
    };
  });

  // Der Satz nennt, was als Nächstes abgeholt wird und an welchem Wochentag.
  const status = next
    ? `Nächste Abholung: ${muellKindsText(next)}, ${next.weekday}.`
    : view.configured
      ? "Keine kommenden Termine."
      : "Keine Termine gepflegt.";
  // Das ruhige Feld zeigt die wichtigste Zahl: die Tage bis zur nächsten Abholung.
  const feld = next
    ? next.daysUntil <= 0
      ? "Heute"
      : next.daysUntil === 1
        ? "Noch 1 Tag"
        : `Noch ${next.daysUntil} Tage`
    : "Kein Termin";

  return (
    <>
      <TvPagePresence stage="tvmuell" title="Müllkarte" hint={status} />
      <TvMuellStart titel="Müll" status={status} feld={feld} karten={karten} />
    </>
  );
}
