import TvUebersicht, { type UebersichtAufgabe, type UebersichtDaten } from "@/components/tv/TvUebersicht";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FAMILY_MINIGAME_MODULES } from "@/lib/familieparty/minigames/games";
import { todayKey } from "@/lib/date";
import { runningRooms } from "@/lib/games/runtime";
import { GAMES } from "@/lib/games/types";
import { buildTaskViews } from "@/lib/haushalt/board";
import { residents } from "@/lib/haushalt/residents";
import { buildWasteView } from "@/lib/haushalt/waste";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { loadStartData } from "@/lib/shell/start-data";
import { readTvKachel } from "@/lib/tv/uebersicht";
import "./uebersicht.css";

export const dynamic = "force-dynamic";

/** Höchstens so viele Aufgaben stehen links; der Rest wird gezählt. */
const MAX_AUFGABEN = 4;

type Aufgabe = {
  id: string;
  title?: string;
  status?: string;
  personId?: string | null;
  areaName?: string | null;
  room?: string | null;
  due?: boolean;
  overdue?: boolean;
};

type Person = { id: string; name: string };

export default async function TvUebersichtPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const alle = buildTaskViews(snapshot) as unknown as Aufgabe[];
  const personen = residents(snapshot.people) as unknown as Person[];
  const nameVon = (id: string | null | undefined) =>
    personen.find((person) => person.id === id)?.name ?? "ohne Zuteilung";

  const offen = alle
    .filter((task) => (task.status ?? "open") === "open")
    .sort((a, b) => Number(Boolean(b.due || b.overdue)) - Number(Boolean(a.due || a.overdue)));

  const aufgaben: UebersichtAufgabe[] = offen.slice(0, MAX_AUFGABEN).map((task) => ({
    id: task.id,
    titel: task.title ?? "Aufgabe",
    person: nameVon(task.personId),
    raum: task.areaName ?? task.room ?? "im Haus",
    ueberfaellig: Boolean(task.overdue),
  }));

  // Haushalt: offene Aufgaben je Person.
  const haushalt = personen.slice(0, 3).map((person) => ({
    name: person.name,
    offen: offen.filter((task) => task.personId === person.id).length,
  }));

  // Essen: das Gericht von heute, sonst das erste aufgedeckte.
  let essen: UebersichtDaten["essen"] = null;
  try {
    const { mealPack } = await loadStartData(viewer);
    if (mealPack) {
      const dayIndex = (new Date(`${dayKey}T00:00:00Z`).getUTCDay() + 6) % 7;
      const revealed = mealPack.cards.filter((card) => card.drawIndex < mealPack.revealedCount);
      const dish = revealed.find((card) => card.dayIndex === dayIndex) ?? revealed[0] ?? null;
      if (dish) essen = { titel: dish.recipe.name, hinweis: dish.recipe.group };
    }
  } catch {
    essen = null;
  }

  // Müll: die nächste Abholung.
  let muell: string | null = null;
  try {
    const waste = buildWasteView(
      await listWasteSchedules(),
      dayKey,
      await listWasteConfirmations(dayKey, dayKey),
      await listWasteExceptions(),
    ) as unknown as { next?: { short?: string; inDays?: number } | null };
    if (waste?.next?.short) {
      const tage = waste.next.inDays ?? 0;
      muell = tage <= 0 ? `${waste.next.short} heute` : `${waste.next.short} in ${tage} ${tage === 1 ? "Tag" : "Tagen"}`;
    }
  } catch {
    muell = null;
  }

  // Spiele: laufende Partie zuerst, dann die am häufigsten gespielten.
  const laufend = runningRooms()
    .slice(0, 3)
    .map((room) => GAMES[room.game]?.title ?? room.game);
  const titelVon = (id: string): string | null => {
    const mini = FAMILY_MINIGAME_MODULES[id as keyof typeof FAMILY_MINIGAME_MODULES]?.title;
    if (mini) return mini;
    const spiel = GAMES[id as keyof typeof GAMES]?.title;
    return spiel ?? null;
  };
  let gezaehlt: string[] = [];
  try {
    const eintraege = await prisma.soloRecord.findMany({ select: { gameId: true, at: true } });
    const zaehler = new Map<string, { n: number; at: number }>();
    for (const eintrag of eintraege) {
      const alt = zaehler.get(eintrag.gameId) ?? { n: 0, at: 0 };
      zaehler.set(eintrag.gameId, { n: alt.n + 1, at: Math.max(alt.at, eintrag.at.getTime()) });
    }
    gezaehlt = [...zaehler.entries()]
      .sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at)
      .map(([id]) => titelVon(id))
      .filter((titel): titel is string => Boolean(titel));
  } catch {
    gezaehlt = [];
  }
  const bekannte = [...gezaehlt, ...Object.values(GAMES).map((game) => game.title)].filter(
    (titel) => !laufend.includes(titel),
  );
  // Kurze Namen: nach dem Doppelpunkt steht der eigentliche Spielname.
  const kurz = (titel: string) => {
    const teil = titel.split(":").pop()?.trim();
    return teil && teil.length > 2 ? teil : titel;
  };
  const spiele = [...laufend, ...new Set(bekannte)].slice(0, 3).map(kurz);

  const daten: UebersichtDaten = {
    aufgaben,
    weitere: Math.max(0, offen.length - MAX_AUFGABEN),
    essen,
    haushalt,
    muell,
    spiele,
    datum: new Date().toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "long" }),
    uhr: new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }),
  };

  const state = readTvKachel();
  return (
    <>
      <TvPagePresence stage="uebersicht" title="Übersicht" hint="Alles auf einem Bild" />
      <TvUebersicht daten={daten} initial={state.kachel} />
    </>
  );
}
