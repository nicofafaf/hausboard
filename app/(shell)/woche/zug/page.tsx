import { headers } from "next/headers";
import { redirect } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import WochenzugPhone from "@/components/zug/WochenzugPhone";
import TvZugRedirect from "@/components/zug/TvZugRedirect";
import { AREA_NAV } from "@/lib/shell/nav";
import { isTvUserAgent } from "@/lib/shell/tvScroll";
import { requireHouseholdPage } from "@/lib/auth";
import { formatWeekRange, todayKey, weekKeyOf } from "@/lib/date";
import { canStartWeekDraw } from "@/lib/zug/store";
import { loadZugView } from "@/lib/zug/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenzug · HausBoard" };

/** Der Wochenzug am Handy: Ergebnis ansehen und als Bewohner starten. */
export default async function WochenzugPage() {
  const viewer = await requireHouseholdPage();
  // Am Fernseher gehört der Zug auf die TV-Ansicht mit großer Taste.
  const userAgent = (await headers()).get("user-agent") ?? "";
  if (isTvUserAgent(userAgent)) redirect("/tv/zug");
  const dayKey = todayKey();
  const view = await loadZugView(dayKey);

  return (
    <TvZugRedirect>
      <DetailPage
        title="Wochenzug"
        context={<p className="stage__day">Woche {weekKeyOf(dayKey)} · {formatWeekRange(dayKey)}</p>}
        nav={AREA_NAV}
        activeHref="/woche"
        back={{ href: "/woche" }}
      >
        <WochenzugPhone initial={view} canStart={canStartWeekDraw(viewer)} />
      </DetailPage>
    </TvZugRedirect>
  );
}
