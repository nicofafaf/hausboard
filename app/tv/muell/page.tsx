import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvMuellStart, { type MuellKarte } from "@/components/tv/TvMuellStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { diffDays, todayKey } from "@/lib/date";
import { loadMuellKarte } from "@/lib/muell/store";
import { muellKindsText, weekdayLong } from "@/lib/muell/karte";
import { serverS } from "@/lib/i18n/seite";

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

  const { s } = await serverS();
  const dayKey = todayKey();
  const view = await loadMuellKarte(dayKey);
  const next = view.next;

  const karten: MuellKarte[] = SORTEN.map((sorte) => {
    const date = view.perKind.find((entry) => entry.info.kind === sorte.kind)?.next ?? null;
    if (!date) {
      return { slug: sorte.kind, titel: s(sorte.titel), wann: s("Kein Termin"), tage: null, href: "/tv/buehne", art: sorte.art };
    }
    const days = diffDays(dayKey, date);
    return {
      slug: sorte.kind,
      titel: s(sorte.titel),
      wann: s(weekdayLong(date)),
      tage: days <= 0 ? s("Heute") : days === 1 ? s("Morgen") : s("in {n} Tagen", { n: days }),
      href: "/tv/buehne",
      art: sorte.art,
    };
  });

  // Der Satz nennt, was als Nächstes abgeholt wird und an welchem Wochentag.
  const status = next
    ? s("Nächste Abholung: {x}, {w}.", { x: s(muellKindsText(next)), w: s(next.weekday) })
    : view.configured
      ? s("Keine kommenden Termine.")
      : s("Keine Termine gepflegt.");
  // Das ruhige Feld zeigt die wichtigste Zahl: die Tage bis zur nächsten Abholung.
  const feld = next
    ? next.daysUntil <= 0
      ? s("Heute")
      : next.daysUntil === 1
        ? s("Noch 1 Tag")
        : s("Noch {n} Tage", { n: next.daysUntil })
    : s("Kein Termin");

  return (
    <>
            <TvPagePresence stage="tvmuell" title={s("Müllkarte")} hint={status} />
      <TvMuellStart titel={s("Müll")} status={status} feld={feld} karten={karten} />
    </>
  );
}
