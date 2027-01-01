import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvTimer from "@/components/tv/TvTimer";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { serverS } from "@/lib/i18n/seite";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Timer · TV · HausBoard" };

/** W5 P1: Timer am TV mit Countdown, Steuerung per Fernbedienung. */
export default async function TvTimerPage({
  searchParams,
}: {
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const { s } = await serverS();
  // W11 P1: Nur mit Prüfflag startet der Timer im laufenden Zustand für den Sprachscan.
  const testLaeuft = testDialogAus((searchParams ? await searchParams : undefined)?.test_dialog, ["timer-lauf"]) === "timer-lauf";

  return (
    <>
      <TvPagePresence stage="heute" title={s("Timer")} hint={s("Countdown")} />
      <TvTimer startLaeuft={testLaeuft} />
    </>
  );
}
