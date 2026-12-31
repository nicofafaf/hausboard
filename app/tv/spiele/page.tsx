import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvSpieleStart, { type SpieleKarte } from "@/components/tv/TvSpieleStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { endOfIsoWeek, startOfIsoWeek, todayKey } from "@/lib/date";
import { listKopfgeldRooms } from "@/lib/kopfgeld/runtime";
import { listNullstundeRooms } from "@/lib/nullstunde/runtime";
import { listSchwarzmarktRooms } from "@/lib/schwarzmarkt/runtime";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { loadKistenOverview } from "@/lib/kisten/store";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";
import { SPIEL_NAMEN, chronikTagKurz, loadLetzteChronik, type ChronikEintrag } from "@/lib/spiele/chronik";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiele · TV · HausBoard" };

/** Spiele am TV: die drei Ziele, die die Seite schon hatte, mit eigenem Bild und Zustand. */
export default async function TvSpielePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const kopfgeldRoom = listKopfgeldRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  const nullstundeRoom =
    listNullstundeRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  const schwarzmarktRoom =
    listSchwarzmarktRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  let kisten: { balance: number; latest: boolean } | null = null;
  try {
    const overview = await loadKistenOverview();
    kisten = { balance: overview.balance, latest: overview.latest !== null };
  } catch {
    // Ohne Kistendaten bleibt die Karte ruhig.
  }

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

  // Letzte beendete Partie aus der Spiel-Chronik (nur Haushaltspersonen).
  let letztePartie: ChronikEintrag | null = null;
  try {
    letztePartie = await loadLetzteChronik();
  } catch {
    // Ohne Chronik bleibt der ruhige Standardsatz.
  }

  const status = letztePartie
    ? `Letzte Partie: ${SPIEL_NAMEN[letztePartie.game]} · ${letztePartie.winnerName ?? letztePartie.result ?? "Beendet"} · ${chronikTagKurz(letztePartie.playedAt)}`
    : "Noch keine Partie gespielt. Activity und FamilieParty warten.";

  const karten: SpieleKarte[] = [
    {
      slug: "familieparty",
      titel: "FamilieParty",
      kategorie: "PARTYSPIEL",
      text: "Startet am Handy",
      beschreibung: "Reihum, mit dem Handy in der Hand. Der Fernseher führt durch den Abend.",
      href: "/tv/familieparty",
      bild: "/art/salon/figur-kleine-flamme.webp",
    },
    {
      slug: "activity",
      titel: "Activity",
      kategorie: "PARTYSPIEL",
      text: "Startet am Handy",
      beschreibung: "Begriffe raten, bevor die Zeit abläuft. Das Handy zeigt den Begriff.",
      href: "/tv/activity",
      bild: "/art/salon/figur-wettmeister.webp",
    },
    {
      slug: "kopfgeld",
      titel: "Kopfgeld",
      kategorie: "DEDUKTION",
      text: "Startet am TV",
      beschreibung: "Das Handy ist die Lupe. Der Fernseher zeigt das Revier.",
      href: "/tv/kopfgeld",
      bild: "/art/salon/figur-mondwaechter.webp",
    },
    {
      slug: "nullstunde",
      titel: "Nullstunde",
      kategorie: "DEDUKTION",
      text: "Startet am TV",
      beschreibung: "Die letzte Stunde schlägt. Das Handy sucht, der Fernseher hält die Zeit.",
      href: "/tv/nullstunde",
      bild: "/art/salon/figur-schluesselwart.webp",
    },
    {
      slug: "schwarzmarkt",
      titel: "Schwarzmarkt",
      kategorie: "HANDEL",
      text: "Startet am TV",
      beschreibung: "Handeln, feilschen, Taler zählen. Am Ende steht die Abendwertung.",
      href: "/tv/schwarzmarkt",
      bild: "/art/salon/figur-talerhueter.webp",
    },
    {
      slug: "kistenstaffel",
      titel: "Kistenstapel",
      kategorie: "HANDEL",
      text: "Startet am TV",
      beschreibung:
        kisten === null
          ? "Die Kisten warten. Öffne sie und zähle die Taler mit."
          : kisten.latest
            ? `${kisten.balance} Taler auf dem Stapel. Öffne die Kisten und zähle mit.`
            : "Noch kein Zug. Öffne die Kisten und zähle mit.",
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
      beschreibung:
        woche !== null && woche.count > 0
          ? "Was am Tisch geschah, hat die Chronistin diese Woche aufgeschrieben."
          : "Noch nichts aufgeschrieben. Die Chronistin zeigt, was am Tisch geschah.",
      href: "/tv/rueckblick",
      bild: "/art/salon/figur-chronistin.webp",
    },
  ];

  return (
    <>
      <TvPagePresence stage="spiele" title="Spiele" hint="FamilieParty, Activity, Kistenstapel, Rückblick und Kopfgeld" />
      <TvSpieleStart titel="Spiele" status={status} feld={`${karten.length} Spiele`} karten={karten} />
    </>
  );
}
