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

  // Der Satz meint nur die Räume auf dem Schirm, damit er zu den Karten passt.
  const offenAufDemSchirm = RAEUME.reduce((summe, raum) => summe + offenFuer(raum.areaId), 0);
  const status =
    offenAufDemSchirm === 0
      ? "In diesen Räumen sind keine Aufgaben offen."
      : offenAufDemSchirm === 1
        ? "In diesen Räumen ist 1 Aufgabe offen."
        : `In diesen Räumen sind ${offenAufDemSchirm} Aufgaben offen.`;
  const feld = `${karten.length} Räume`;
  // Die Gesamtzahl steht höchstens einmal und nur, wenn sie abweicht.
  const offenGesamt = house.openCount;
  const gesamt =
    offenGesamt === offenAufDemSchirm
      ? null
      : offenGesamt === 1
        ? "Im ganzen Haus 1."
        : `Im ganzen Haus ${offenGesamt}.`;

  return (
    <>
      <TvPagePresence stage="haus" title="Haus" hint={`${house.floors.length} Etagen · ${offenAufDemSchirm} offen`} />
      <TvHausStart titel="Haus" status={status} gesamt={gesamt} feld={feld} karten={karten} />
    </>
  );
}
