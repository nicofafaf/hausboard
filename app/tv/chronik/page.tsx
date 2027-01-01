import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvChronikStart from "@/components/tv/TvChronikStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey } from "@/lib/date";
import { loadChronik } from "@/lib/mythic/chronik";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hauschronik · TV · HausBoard" };

/** Hauschronik am TV: eigenes Keyart, Kopf wie der Start, letzte Einträge als Karten. */
export default async function TvChronikPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const dayKey = todayKey();
  const { s } = await serverS();
  const entries = await loadChronik();
  const eintraege = entries.map((entry) => ({
    id: entry.id,
    recipeName: entry.recipeName,
    personName: entry.personName,
    chestLabel: entry.chestLabel,
    drawnAt: entry.drawnAt,
  }));

  return (
    <>
      <TvPagePresence stage="chronik" title={s("Hauschronik")} hint={s("Mythic am TV")} />
      <TvChronikStart titel={s("Chronik")} wocheAb={startOfIsoWeek(dayKey)} eintraege={eintraege} />
    </>
  );
}
