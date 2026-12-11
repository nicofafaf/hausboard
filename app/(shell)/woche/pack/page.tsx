import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import { AREA_NAV } from "@/lib/shell/nav";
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
    <DetailPage
      title="Wochenpack"
      context={<p className="stage__day">Woche {weekKey.split("-W")[1]}</p>}
      nav={AREA_NAV}
      activeHref="/woche"
      back={{ href: "/woche", label: "Woche" }}
    >
      {pushCount === 0 ? (
        <p className="notice wpack__notice">
          Kein Push eingerichtet. Das Pack liegt hier.{" "}
          <Link href="/einstellungen">Einstellungen</Link>
        </p>
      ) : null}
      <WeekPackExperience pack={pack} locked={Boolean(pack.lockedAt)} />
    </DetailPage>
  );
}
