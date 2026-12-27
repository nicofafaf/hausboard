import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import ActivityTv from "@/components/activity/ActivityTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { publicActivity } from "@/lib/activity/engine";
import { getActivityRoom, latestActivityRoom, openTvActivityRoom } from "@/lib/activity/runtime";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Activity · TV · HausBoard" };

/**
 * Activity am TV: Bühne und Anzeigetafel. Der Fernseher zeigt Timer,
 * Kategorie, Runde, aktives Team und Punkte – den Begriff nie. Ohne Raum
 * wartet er ruhig und übernimmt den jüngsten Raum, sobald das Handy ihn
 * eröffnet.
 */
export default async function TvActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const params = await searchParams;
  const requested = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  // Der Fernseher öffnet die Runde selbst: Der Code steht sofort groß mit QR.
  const room =
    (requested ? getActivityRoom(requested) : null) ??
    latestActivityRoom() ??
    openTvActivityRoom(viewer.personId);
  const hint =
    room.phase === "spiel"
      ? "Runde läuft"
      : room.phase === "lobby"
        ? room.nextAt !== null
          ? "Gleich geht's los"
          : "Code steht bereit"
        : room.phase === "zug_ende"
          ? "Zwischenstand"
          : "Endstand";

  return (
    <>
      <TvPagePresence stage="spiele" title="Activity" hint={hint} />
      <ActivityTv
        code={room?.code ?? null}
        initial={room ? publicActivity(room, "tv", Date.now()) : null}
      />
    </>
  );
}
