import Link from "next/link";
import LiveRefresher from "@/components/ui/LiveRefresher";
import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import { requireHouseholdPage } from "@/lib/auth";
import { countPushSubscriptions } from "@/lib/repo";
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
  const pushCount = await countPushSubscriptions(viewer.personId);

  return (
    <main className="wpack-page">
      <header className="wpack-page__head">
        <Link className="wpack-page__back" href="/woche">
          <span aria-hidden>‹</span> Woche
        </Link>
        <span className="wpack-page__label">Wochenpack</span>
      </header>

      {pushCount === 0 ? (
        <p className="notice wpack__notice">
          Kein Push eingerichtet. Das Pack liegt hier.{" "}
          <Link href="/einstellungen">Einstellungen</Link>
        </p>
      ) : null}

      <WeekPackExperience pack={pack} locked={Boolean(pack.lockedAt)} />
      <LiveRefresher />
    </main>
  );
}
