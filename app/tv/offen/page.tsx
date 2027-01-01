import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvOffenStart from "@/components/tv/TvOffenStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTvOffen } from "@/lib/haushalt/tvOffen";
import { loadSnapshot } from "@/lib/repo";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Offene Aufgaben · TV · HausBoard" };

/**
 * Offene Aufgaben am TV: oben die Zahlen (überfällig und offen), darunter der
 * ruhige Satz, was jetzt zu tun ist, und die überfälligsten Aufgaben, älteste
 * zuerst (höchstens fünf). Ist nichts überfällig, stehen dort „Nichts
 * überfällig“ und die nächsten fälligen Aufgaben. Dieselbe Sicht wie die
 * Hauszahlen der Übersicht: nur die drei Haushaltsmitglieder, keine privaten
 * Bereiche, keine Gäste.
 */
export default async function TvOffenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const snapshot = await loadSnapshot(todayKey());
  const view = buildTvOffen(snapshot);
  const hint =
    view.ueberfaellig > 0
      ? s("{n} überfällig, {m} offen", { n: view.ueberfaellig, m: view.offen })
      : s("Nichts überfällig, {m} offen", { m: view.offen });

  return (
    <>
      <TvPagePresence stage="uebersicht" title={s("Offene Aufgaben")} hint={hint} />
      <TvOffenStart view={view} />
    </>
  );
}
