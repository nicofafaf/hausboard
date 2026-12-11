import { forbidden, notFound, redirect } from "next/navigation";
import WeekPackTv from "@/components/wochenpack/WeekPackTv";
import LiveRefresher from "@/components/ui/LiveRefresher";
import { prisma } from "@/lib/db";
import { canSeeTv } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";
import { ensureWeekPack, getWeekPack } from "@/lib/wochenpack/store";
import "../../../wochenpack.css";

export const dynamic = "force-dynamic";

export default async function EssenTvBoxPage({ params }: { params: Promise<{ box: string }> }) {
  const { box } = await params;
  const found = BOXES.find((entry) => entry.id === box);
  if (!found) notFound();
  const boxId = found.id as BoxId;
  const viewer = await getViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const pack =
    boxId === "alltag"
      ? await ensureWeekPack({
          weekKey,
          startsOn,
          personId: "personId" in viewer ? viewer.personId : "tv",
          boxId,
        })
      : await getWeekPack(weekKey, boxId);
  if (!pack) redirect("/tv/essen");
  const peopleCount = await prisma.person.count({
    where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
  });

  return (
    <>
      <WeekPackTv
        pack={pack}
        locked={Boolean(pack.lockedAt)}
        peopleCount={Math.max(1, peopleCount)}
        boxId={boxId}
      />
      <LiveRefresher />
    </>
  );
}
