import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvKochRad from "@/components/tv/TvKochRad";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { ladeKochrad } from "@/lib/tv/kochrad";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Koch-Rad · TV · HausBoard" };

/** W5 P12: Koch-Rad mit Gerichten aus dem Wochenpack. */
export default async function TvKochradPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const gerichte = await ladeKochrad();

  return (
    <>
      <TvPagePresence stage="essen" title={s("Koch-Rad")} hint={s("Gericht drehen")} />
      <TvKochRad gerichte={gerichte} />
    </>
  );
}
