import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvSonntagStart, { type SonntagKarte } from "@/components/tv/TvSonntagStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { addDays, todayKey, weekdayIndex, type DayKey } from "@/lib/date";
import { SONNTAG_STEPS, buildSonntagAusblick, sonntagRitualDay } from "@/lib/deintag/sonntag";
import { loadMuellAdminData } from "@/lib/muell/store";
import { loadTalerWeek } from "@/lib/taler/store";
import { formatEuro } from "@/lib/taler/woche";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonntag · TV · HausBoard" };

function shortDate(key: DayKey): string {
  return `${key.slice(8, 10)}.${key.slice(5, 7)}.`;
}

function listeMitUnd(teile: string[]): string {
  if (teile.length <= 1) return teile[0] ?? "";
  return `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;
}

/**
 * Sonntag am TV: eigenes Keyart, Kopf wie der Start, Status mit Datum und
 * Schritten, die vier vorhandenen Schritte des Sonntagsrituals als Karten.
 * Das Ritual selbst bleibt unter `/tv/sonntag/ritual` erreichbar.
 */
export default async function TvSonntagPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const dayKey = todayKey();
  const [taler, muellData] = await Promise.all([
    loadTalerWeek(sonntagRitualDay(dayKey)),
    loadMuellAdminData(dayKey),
  ]);
  const ausblick = buildSonntagAusblick({
    dayKey,
    appointments: muellData.effective,
    cycles: [],
  });
  const previous = taler.previous;
  const current = taler.current;

  // Der nächste Sonntag (heute, wenn heute Sonntag ist).
  const sonntag = addDays(dayKey, 6 - weekdayIndex(dayKey));
  const status = s("Sonntag, {d} · {steps}.", { d: shortDate(sonntag), steps: listeMitUnd(SONNTAG_STEPS.map((step) => s(step.label))) });
  // Das ruhige Feld zeigt die wichtigste Zahl: die Taler der abgeschlossenen Woche.
  const feld = s("{n} Taler gutgeschrieben", { n: previous.totalCreditedTaler });

  const zustaende = [
    s("{n} Taler gutgeschrieben", { n: previous.totalCreditedTaler }),
    s("{p} Punkte · {e} ausgegeben · {s} gespart", { p: previous.totalPoints, e: formatEuro(previous.totalSpentCents), s: formatEuro(previous.savedCents) }),
    current.hasBudget ? s("{e} pro Woche", { e: formatEuro(current.budgetCents) }) : s("Noch kein Budget gesetzt"),
    s("Geräte-Rotation und Müll der neuen Woche"),
  ];

  const karten: SonntagKarte[] = SONNTAG_STEPS.map((step, index) => ({
    slug: step.id,
    titel: s(step.label),
    zustand: zustaende[index],
    href: `/tv/sonntag/ritual?schritt=${index}`,
    symbol: step.id,
  }));

  return (
    <>
      <TvPagePresence stage="tvsonntag" title={s("Sonntag")} hint={status} />
      <TvSonntagStart titel={s("Sonntag")} status={status} feld={feld} karten={karten} />
    </>
  );
}
