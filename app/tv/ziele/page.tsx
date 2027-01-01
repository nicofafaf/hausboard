import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvWochenziele from "@/components/tv/TvWochenziele";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { ladeWochenzielUebersicht } from "@/lib/haushalt/wochenziel";
import { prisma } from "@/lib/db";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wochenziel · TV · HausBoard" };

/** W5 P6: ruhige Wochenziel-Balken aller Haushaltspersonen am TV. */
export default async function TvZielePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const dayKey = todayKey();
  const people = await prisma.person.findMany({
    where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
    orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  const zeilen = await ladeWochenzielUebersicht(people, dayKey);

  return (
    <>
      <TvPagePresence stage="uebersicht" title={s("Wochenziel")} hint={s("Aufgaben diese Woche")} />
      <TvWochenziele zeilen={zeilen} />
    </>
  );
}
