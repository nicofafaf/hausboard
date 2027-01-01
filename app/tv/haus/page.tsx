import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvHausStart, { type HausKarte } from "@/components/tv/TvHausStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { HAUS_RAEUME } from "@/lib/haushalt/hausRaeume";
import { loadSnapshot } from "@/lib/repo";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Haus am TV · HausBoard" };

export default async function TvHausPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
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

  const karten: HausKarte[] = HAUS_RAEUME.map((raum) => {
    const offen = offenFuer(raum.areaId);
    return {
      slug: raum.slug,
      titel: s(raum.titel),
      text: offen > 0 ? s("{n} offen", { n: offen }) : s("Nichts offen"),
      href: `/haus/${raum.areaId}`,
      art: raum.art,
    };
  });

  // Der Satz meint nur die Räume auf dem Schirm, damit er zu den Karten passt.
  const offenAufDemSchirm = HAUS_RAEUME.reduce((summe, raum) => summe + offenFuer(raum.areaId), 0);
  const status =
    offenAufDemSchirm === 0
      ? s("In diesen Räumen sind keine Aufgaben offen.")
      : offenAufDemSchirm === 1
        ? s("In diesen Räumen ist 1 Aufgabe offen.")
        : s("In diesen Räumen sind {n} Aufgaben offen.", { n: offenAufDemSchirm });
  const feld = s("{n} Räume", { n: karten.length });
  // Die Gesamtzahl steht höchstens einmal und nur, wenn sie abweicht.
  const offenGesamt = house.openCount;
  const gesamt =
    offenGesamt === offenAufDemSchirm
      ? null
      : offenGesamt === 1
        ? s("Im ganzen Haus 1.")
        : s("Im ganzen Haus {n}.", { n: offenGesamt });

  return (
    <>
            <TvPagePresence stage="haus" title={s("Haus")} hint={s("{n} Etagen · {m} offen", { n: house.floors.length, m: offenAufDemSchirm })} />
      <TvHausStart titel={s("Haus")} status={status} gesamt={gesamt} feld={feld} karten={karten} />
    </>
  );
}
