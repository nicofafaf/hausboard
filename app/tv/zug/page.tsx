import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvZugStart, { type ZugStartKarte } from "@/components/tv/TvZugStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadZugView } from "@/lib/zug/server";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wochenzug · TV · HausBoard" };

/** Eigenes Zeichen je Gerätedienst aus der festen Rotation. */
function zeichenFuer(duty: string): ZugStartKarte["symbol"] {
  if (duty === "Spülmaschine") return "spuelen";
  if (duty === "Waschmaschine") return "waesche";
  return "frei";
}

/**
 * Wochenzug am TV: eigenes Keyart, Kopf wie der Start, Status mit Woche und
 * Gerätedienst, die Personen aus `loadZugView` als Karten. Die Ziehung selbst
 * bleibt unter `/tv/zug/ziehen` erreichbar.
 */
export default async function TvZugPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const view = await loadZugView(todayKey());
  const gezogen = view.drawId !== null;
  const dienste = view.rotation.entries
    .map((entry) => `${entry.dutyName}: ${entry.personName}`)
    .join(", ");

  // Ein Satz: welche Woche, ob gezogen wurde und wer mit welchem Gerät dran ist.
  const status = gezogen
    ? s("KW {w} · Gezogen, Lauf {r} · {d}.", { w: view.weekNumber, r: view.run, d: dienste })
    : s("KW {w} · Noch kein Zug · {d}.", { w: view.weekNumber, d: dienste });
  // Das ruhige Feld zeigt die wichtigste Zahl: die Personen im Zug.
  const feld = s("{n} Personen", { n: view.people.length });

  const karten: ZugStartKarte[] = view.people.map((person) => ({
    slug: person.personId,
    titel: person.name,
    zustand: gezogen
      ? s(person.points === 1 ? "{p} Punkt · {d}" : "{p} Punkte · {d}", { p: person.points, d: s(person.duty) })
      : s("Noch nicht gezogen · {d}", { d: s(person.duty) }),
    href: "/tv/zug/ziehen",
    symbol: zeichenFuer(person.duty),
  }));

  return (
    <>
      <TvPagePresence stage="zug" title={s("Wochenzug")} hint={status} />
      <TvZugStart titel={s("Wochenzug")} status={status} feld={feld} karten={karten} />
    </>
  );
}
