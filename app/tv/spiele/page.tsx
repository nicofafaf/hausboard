import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvSpieleStart, { type SpieleKarte } from "@/components/tv/TvSpieleStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { endOfIsoWeek, startOfIsoWeek, todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiele · TV · HausBoard" };

/** Spiele am TV: die drei Ziele, die die Seite schon hatte, mit eigenem Bild und Zustand. */
export default async function TvSpielePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  let woche: { count: number } | null = null;
  try {
    const dayKey = todayKey();
    const snapshot = await loadSnapshot(dayKey);
    const summary = buildWeekSummary({
      dayKey,
      people: snapshot.people,
      tasks: buildTaskViews(snapshot),
      completions: snapshot.completions,
      jokers: await listJokersBetween(startOfIsoWeek(dayKey), endOfIsoWeek(dayKey)),
    });
    woche = { count: summary.totalCount };
  } catch {
    // Ohne Rückblickdaten bleibt die Karte ruhig.
  }

  const karten: SpieleKarte[] = [
    {
      slug: "familieparty",
      titel: "FamilieParty",
      kategorie: "PARTYSPIEL",
      text: "Startet am Handy",
      href: "/tv/familieparty",
      bild: "/art/salon/figur-kleine-flamme.webp",
    },
    {
      slug: "activity",
      titel: "Activity",
      kategorie: "PARTYSPIEL",
      text: "Lobby öffnet direkt",
      href: "/tv/activity?start=1",
      bild: "/art/salon/figur-wettmeister.webp",
    },
    {
      slug: "kopfgeld",
      titel: "Kopfgeld",
      kategorie: "DEDUKTION",
      text: "Startet am TV",
      href: "/tv/kopfgeld",
      bild: "/art/salon/figur-mondwaechter.webp",
    },
    {
      slug: "nullstunde",
      titel: "Nullstunde",
      kategorie: "DEDUKTION",
      text: "Startet am TV",
      href: "/tv/nullstunde",
      bild: "/art/salon/figur-schluesselwart.webp",
    },
    {
      slug: "schwarzmarkt",
      titel: "Schwarzmarkt",
      kategorie: "HANDEL",
      text: "Startet am TV",
      href: "/tv/schwarzmarkt",
      bild: "/art/salon/figur-talerhueter.webp",
    },
    {
      slug: "kistenstaffel",
      titel: "Kistenstapel",
      kategorie: "HANDEL",
      text: "Startet am TV",
      href: "/tv/kisten",
      bild: "/art/salon/figur-chronistin.webp",
    },
    {
      slug: "rueckblick",
      titel: "Rückblick",
      kategorie: "CHRONIK",
      text:
        woche === null
          ? "Nicht erreichbar"
          : woche.count === 0
            ? "Diese Woche nichts"
            : `${woche.count} diese Woche`,
      href: "/tv/rueckblick",
      bild: "/art/salon/figur-chronistin.webp",
    },
  ];

  return (
    <>
      <TvPagePresence stage="spiele" title="Spiele" hint="FamilieParty, Activity, Kistenstapel, Rückblick und Kopfgeld" />
      <TvSpieleStart titel="Spiele" feld={`${karten.length} Spiele`} karten={karten} />
    </>
  );
}
