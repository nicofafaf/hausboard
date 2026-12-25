import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvHausStart, { type HausKarte } from "@/components/tv/TvHausStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { loadSnapshot } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Haus am TV · HausBoard" };

/** Die Räume, die am TV als Karten erscheinen, mit eigenem Bild. */
const RAEUME = [
  { slug: "kueche", areaId: "kueche", titel: "Küche", art: "/art/keyart/start/haus/kueche.jpg" },
  { slug: "wohnzimmer", areaId: "wohnzimmer", titel: "Wohnzimmer", art: "/art/keyart/start/haus/wohnzimmer.jpg" },
  { slug: "bad", areaId: "bad_ug", titel: "Bad", art: "/art/keyart/start/haus/bad.jpg" },
  { slug: "flur", areaId: "flur", titel: "Flur", art: "/art/keyart/start/haus/flur.jpg" },
  { slug: "terrasse", areaId: "garten", titel: "Terrasse", art: "/art/keyart/start/haus/terrasse.jpg" },
] as const;

export default async function TvHausPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const snapshot = await loadSnapshot(todayKey());
  const house = buildTvHouse(snapshot);
  const tasks = buildTaskViews(snapshot);

  const offenFuer = (areaId: string) =>
    tasks.filter(
      (task) =>
        task.areaId === areaId &&
        task.scope === "SHARED" &&
        !task.voluntary &&
        task.due &&
        !task.completedInPeriod,
    ).length;

  const karten: HausKarte[] = RAEUME.map((raum) => {
    const offen = offenFuer(raum.areaId);
    return {
      slug: raum.slug,
      titel: raum.titel,
      text: offen > 0 ? `${offen} offen` : "Nichts offen",
      href: `/haus/${raum.areaId}`,
      art: raum.art,
    };
  });

  const offenGesamt = house.openCount;
  const status =
    offenGesamt === 0
      ? "Im Haus ist alles erledigt."
      : offenGesamt === 1
        ? "Im Haus ist 1 Aufgabe offen."
        : `Im Haus sind ${offenGesamt} Aufgaben offen.`;
  const raeumeMitAufgaben = karten.filter((karte) => !/^Nichts offen$/.test(karte.text)).length;
  const feld =
    raeumeMitAufgaben === 0
      ? "Alle Räume ruhig"
      : `${raeumeMitAufgaben} ${raeumeMitAufgaben === 1 ? "Raum" : "Räume"} mit Aufgaben`;

  return (
    <>
      <TvPagePresence stage="haus" title="Haus" hint={`${house.floors.length} Etagen · ${offenGesamt} offen`} />
      <TvHausStart titel="Haus" status={status} feld={feld} karten={karten} />
    </>
  );
}
