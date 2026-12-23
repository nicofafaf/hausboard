import { forbidden, notFound, redirect } from "next/navigation";
import WeekPackTv from "@/components/wochenpack/WeekPackTv";
import LiveRefresher from "@/components/ui/LiveRefresher";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { prisma } from "@/lib/db";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";
import { ensureWeekPack, getWeekPack } from "@/lib/wochenpack/store";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { getSetting } from "@/lib/repo";
import { DISPLAY_SETTINGS_KEY, parseDisplaySettings } from "@/lib/settings/model";
import "../../../wochenpack.css";
import "../essen-tv.css";

export const dynamic = "force-dynamic";

export default async function EssenTvBoxPage({ params }: { params: Promise<{ box: string }> }) {
  const { box } = await params;
  const found = BOXES.find((entry) => entry.id === box);
  if (!found) notFound();
  const boxId = found.id as BoxId;
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const existing = await getWeekPack(weekKey, boxId);
  if (!existing) {
    const { freeSlots } = await loadShelf(weekKey);
    if (freeSlots === 0) redirect("/tv/essen");
  }
  const pack = existing
    ? existing
    : boxId === "alltag"
      ? await ensureWeekPack({
          weekKey,
          startsOn,
          personId: "personId" in viewer ? viewer.personId : "tv",
          boxId,
        })
      : null;
  if (!pack) redirect("/tv/essen");
  const [peopleCount, displayRaw] = await Promise.all([
    prisma.person.count({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
    }),
    getSetting(DISPLAY_SETTINGS_KEY),
  ]);
  const soundEnabled = parseDisplaySettings(displayRaw).mealSound;

  return (
    <>
      <TvPagePresence stage="essen" title="Wochenpack" hint={found.label} />
      <WeekPackTv
        pack={pack}
        locked={Boolean(pack.lockedAt)}
        peopleCount={Math.max(1, peopleCount)}
        boxId={boxId}
        soundEnabled={soundEnabled}
      />
      <LiveRefresher />
    </>
  );
}
