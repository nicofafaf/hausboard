import AreaCarousel from "@/components/shell/AreaCarousel";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { buildTodayView } from "@/lib/haushalt/board";
import { addDays, todayKey } from "@/lib/date";
import { GAME_IDS } from "@/lib/games/types";
import { buildHouseView } from "@/lib/haushalt/house";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { assigneeForWeek } from "@/lib/haushalt/rotation";
import { buildWasteView } from "@/lib/haushalt/waste";
import { buildAreaFacts, type ShellFacts } from "@/lib/shell/facts";
import "./(shell)/shell.css";

export const dynamic = "force-dynamic";

/**
 * Startbildschirm der Konsole: sechs Bereiche, einer pro Bildschirm.
 * Die Zustandszeile je Bereich kommt aus dem echten Bestand (Aufgaben,
 * Rotation, Mülltermine) – was nicht belegt ist, bleibt leer.
 */
export default async function ConsolePage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const viewerId = viewer.kind === "family" ? viewer.personId : null;
  const rotation = assigneeForWeek(dayKey, snapshot.people, snapshot.pauses);
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );

  const facts: ShellFacts = {
    openToday: viewerId ? buildTodayView(snapshot, viewerId).totalOpen : null,
    openHouse: viewerId ? buildHouseView(snapshot, viewerId).openCount : null,
    rotationName: rotation?.name ?? null,
    nextWaste: waste.next
      ? {
          label: waste.nextPickups.map((pickup) => pickup.label).join(" & "),
          daysUntil: waste.next.daysUntil,
        }
      : null,
    peopleCount: snapshot.people.filter((person) => person.active).length,
    gameCount: GAME_IDS.length,
  };

  return <AreaCarousel facts={buildAreaFacts(facts)} />;
}
