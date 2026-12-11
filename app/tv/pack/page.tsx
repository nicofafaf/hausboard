import { forbidden, redirect } from "next/navigation";
import LiveRefresher from "@/components/ui/LiveRefresher";
import WeekPackTv from "@/components/wochenpack/WeekPackTv";
import { canSeeTv } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { ensureWeekPack } from "@/lib/wochenpack/store";
import "../../wochenpack.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenpack · TV" };

export default async function WeekPackTvPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const pack = await ensureWeekPack({
    weekKey,
    startsOn: startOfIsoWeek(day),
    personId: "tv",
  });

  return (
    <>
      <LiveRefresher />
      <WeekPackTv pack={pack} locked={Boolean(pack.lockedAt)} />
    </>
  );
}
