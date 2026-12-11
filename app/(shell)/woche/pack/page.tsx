import LiveRefresher from "@/components/ui/LiveRefresher";
import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import { requireHouseholdPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { ensureWeekPack } from "@/lib/wochenpack/store";
import "../../../wochenpack.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenpack · HausBoard" };

export default async function WeekPackPage() {
  const viewer = await requireHouseholdPage();
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const pack = await ensureWeekPack({ weekKey, startsOn, personId: viewer.personId });
  const peopleCount = await prisma.person.count({ where: { active: true } });

  return (
    <main className="wpack-page">
      <WeekPackExperience
        pack={pack}
        locked={Boolean(pack.lockedAt)}
        peopleCount={Math.max(1, peopleCount)}
      />
      <LiveRefresher />
    </main>
  );
}
