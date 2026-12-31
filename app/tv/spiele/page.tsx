import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvSpieleStart, { type SpieleKarte } from "@/components/tv/TvSpieleStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { endOfIsoWeek, startOfIsoWeek, todayKey } from "@/lib/date";
import { runningRooms } from "@/lib/games/runtime";
import { latestActivityRoom } from "@/lib/activity/runtime";
import { listKopfgeldRooms } from "@/lib/kopfgeld/runtime";
import { listNullstundeRooms } from "@/lib/nullstunde/runtime";
import { listSchwarzmarktRooms } from "@/lib/schwarzmarkt/runtime";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { loadKistenOverview } from "@/lib/kisten/store";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";
import { SPIEL_NAMEN, chronikTagKurz, loadChronikZwischen, loadLetzteChronik, type ChronikEintrag } from "@/lib/spiele/chronik";
import { spielwocheFuer } from "@/lib/spiele/woche";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiele · TV · HausBoard" };

/** Spiele am TV: die drei Ziele, die die Seite schon hatte, mit eigenem Bild und Zustand. */
export default async function TvSpielePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const now = Date.now();
  const running = runningRooms(now, "familieparty")[0] ?? null;
  const kopfgeldRoom = listKopfgeldRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  const nullstundeRoom =
    listNullstundeRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  const schwarzmarktRoom =
    listSchwarzmarktRooms().find((raum) => raum.status === "LOBBY" || raum.status === "RUNNING") ?? null;
  const activityRoom = latestActivityRoom();
  const activity =
    activityRoom && (activityRoom.phase === "spiel" || activityRoom.phase === "zug_ende")
      ? activityRoom
      : null;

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

  // Spielwoche (M4): ruhiges Wochenziel, nur aus Chronik-Einträgen der ISO-Woche.
  let spielwoche: { kurz: string; anzeige: string; erfuellt: boolean } | null = null;
  try {
    const tag = todayKey();
    const fortschritt = spielwocheFuer(new Date(), await loadChronikZwischen(startOfIsoWeek(tag), endOfIsoWeek(tag)));
    spielwoche = { kurz: fortschritt.kurz, anzeige: fortschritt.anzeige, erfuellt: fortschritt.erfuellt };
  } catch {
    // Ohne Chronik bleibt die Zeile ruhig weg.
  }

  const status = running
    ? `FamilieParty läuft · Runde ${running.round} von ${running.totalRounds}.`
    : activity
      ? "Activity läuft · bis eine Figur im Ziel ist."
      : letztePartie
        ? `Letzte Partie: ${SPIEL_NAMEN[letztePartie.game]} · ${letztePartie.winnerName ?? letztePartie.result ?? "Beendet"} · ${chronikTagKurz(letztePartie.playedAt)}`
        : "FamilieParty, Activity, Kistenstaffel, Rückblick und Kopfgeld.";

  const karten: SpieleKarte[] = [
    {
      slug: "familieparty",
      titel: "FamilieParty",
      text: running ? "Runde läuft" : "Startet am Handy",
      href: "/tv/familieparty",
      art: "/art/keyart/start/spiele/familieparty.jpg",
    },
    {
      slug: "activity",
      titel: "Activity",
      text: activity
        ? "Partie läuft"
        : activityRoom?.phase === "lobby"
          ? "Lobby offen"
          : "Startet am Handy",
      href: "/tv/activity",
      art: "/art/keyart/start/spiele/activity.jpg",
    },
    {
      slug: "kopfgeld",
      titel: "Kopfgeld",
      text:
        kopfgeldRoom === null
          ? "Startet am TV"
          : kopfgeldRoom.status === "LOBBY"
            ? "Lobby offen"
            : "Runde läuft",
      href: "/tv/kopfgeld",
      art: "/kulissen/kopfgeld-tisch.png",
    },
    {
      slug: "nullstunde",
      titel: "Nullstunde",
      text:
        nullstundeRoom === null
          ? "Startet am TV"
          : nullstundeRoom.status === "LOBBY"
            ? "Lobby offen"
            : "Runde läuft",
      href: "/tv/nullstunde",
      art: "/art/keyart/start/spiele/nullstunde.jpg",
    },
    {
      slug: "schwarzmarkt",
      titel: "Schwarzmarkt",
      text:
        schwarzmarktRoom === null
          ? "Startet am TV"
          : schwarzmarktRoom.status === "LOBBY"
            ? "Lobby offen"
            : "Runde läuft",
      href: "/tv/schwarzmarkt",
      art: "/art/keyart/start/spiele/schwarzmarkt.jpg",
    },
    {
      slug: "kistenstaffel",
      titel: "Kistenstaffel",
      text: kisten === null ? "Nicht erreichbar" : kisten.latest ? `${kisten.balance} Taler` : "Noch kein Zug",
      href: "/tv/kisten",
      art: "/art/keyart/start/spiele/kistenstaffel.jpg",
    },
    {
      slug: "rueckblick",
      titel: "Rückblick",
      text:
        woche === null
          ? "Nicht erreichbar"
          : woche.count === 0
            ? "Diese Woche nichts"
            : `${woche.count} diese Woche`,
      href: "/tv/rueckblick",
      art: "/art/keyart/start/spiele/rueckblick.jpg",
    },
  ];

  return (
    <>
      <TvPagePresence stage="spiele" title="Spiele" hint="FamilieParty, Activity, Kistenstaffel, Rückblick und Kopfgeld" />
      <TvSpieleStart titel="Spiele" status={status} feld={`${karten.length} Spiele`} karten={karten} spielwoche={spielwoche} />
    </>
  );
}
