import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvUebersichtStart, { type TvKarte } from "@/components/tv/TvUebersichtStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { runningRooms } from "@/lib/games/runtime";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { buildWasteView } from "@/lib/haushalt/waste";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { countPairedRemotes } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Nächste Müllabholung, wie sie die bisherige Übersicht schon zeigt. */
async function naechsteAbholung(dayKey: string): Promise<{ short: string; inDays: number } | null> {
  try {
    const waste = (await buildWasteView(
      await listWasteSchedules(),
      dayKey,
      await listWasteConfirmations(dayKey, dayKey),
      await listWasteExceptions(),
    )) as unknown as { next?: { short?: string; inDays?: number } | null };
    if (waste?.next?.short) return { short: waste.next.short, inDays: waste.next.inDays ?? 0 };
  } catch {
    // Ohne Müllplan bleibt die Karte ruhig.
  }
  return null;
}

function tageText(tage: number): string {
  if (tage <= 0) return "heute";
  return `in ${tage} ${tage === 1 ? "Tag" : "Tagen"}`;
}

export default async function TvUebersichtPage({
  searchParams,
}: {
  searchParams: Promise<{ ruhe?: string }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const params = await searchParams;
  const ruhe = params.ruhe === "1";
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const house = buildTvHouse(snapshot);
  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;
  const abholung = await naechsteAbholung(dayKey);
  const gekoppelt = (await countPairedRemotes()) > 0;

  const offen = house.openCount;
  const status = running
    ? `FamilieParty läuft · Runde ${running.round} von ${running.totalRounds}.`
    : abholung
      ? `Nächste Abholung: ${abholung.short} ${tageText(abholung.inDays)}.`
      : "Gerade läuft nichts.";
  const feld = offen === 0 ? "Alles erledigt" : offen === 1 ? "1 Aufgabe offen" : `${offen} Aufgaben offen`;

  const karten: TvKarte[] = [
    {
      slug: "fernbedienung",
      titel: "Fernbedienung",
      text: gekoppelt ? "Gekoppelt" : "Nicht gekoppelt",
      href: "/tv/koppeln",
      art: "/art/keyart/start/tv/fernbedienung.jpg",
    },
    {
      slug: "familieparty",
      titel: "FamilieParty",
      text: running ? "Runde läuft" : "Startet am Handy",
      href: "/tv/familieparty",
      art: "/art/keyart/start/tv/familieparty.jpg",
    },
    {
      slug: "raeume",
      titel: "Räume",
      text: offen === 0 ? "Nichts offen" : offen === 1 ? "1 offen" : `${offen} offen`,
      href: "/tv/haus",
      art: "/art/keyart/start/tv/raeume.jpg",
    },
    {
      slug: "ruhebildschirm",
      titel: "Ruhebildschirm",
      text: "Nach 2 Minuten",
      href: "/tv/uebersicht?ruhe=1",
      art: "/art/keyart/start/tv/ruhebildschirm.jpg",
    },
    {
      slug: "muell",
      titel: "Müll",
      text: abholung ? tageText(abholung.inDays) : "Nichts geplant",
      href: "/tv/muell",
      art: "/art/keyart/start/tv/muell.jpg",
    },
  ];

  return (
    <>
      <TvPagePresence stage="uebersicht" title="TV" hint="Fernbedienung, FamilieParty und Räume" />
      <TvUebersichtStart titel="TV" status={status} feld={feld} karten={karten} ruhe={ruhe} />
    </>
  );
}
