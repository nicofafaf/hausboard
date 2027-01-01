/**
 * Welle W6 P3: Prüfdaten für Tausch, Urlaub und Einkauf im Seed.
 *
 * Damit die Wege aus W5 (Tausch bestätigen, TV-Zeile „im Urlaub", Einkauf
 * live) im Browser sichtbar sind, legt der Seed drei stabile Prüf-Dinge an:
 *  - eine offene Tauschanfrage Nico → Selina für eine Aufgabe von Nico,
 *  - einen Urlaub für Lukas von heute bis in drei Tagen,
 *  - vier offene Einkaufsartikel.
 *
 * Alle Einträge haben feste IDs (`seed-…`) und werden nur erstellt, wenn sie
 * fehlen (`update: {}`). Echte Nutzerdaten werden nie überschrieben.
 *
 * Schalter: `HAUSBOARD_SEED_PRUEFDATEN=1` erzwingt die Prüfdaten, `=0` schaltet
 * sie ab. Ohne Schalter laufen sie nur außerhalb von `production` oder in der
 * Prüfumgebung (`TV_CHECK_DATABASE_URL` / `HAUSBOARD_TV_CHECK=1`).
 */

export const PRUEFDATEN_PREFIX = "seed-";

export const PRUEF_TASK_HANDOVER_ID = "seed-tausch-nico-selina";
export const PRUEF_PAUSE_ID = "seed-urlaub-lukas";
export const PRUEF_SHOPPING_IDS = [
  "seed-einkauf-milch",
  "seed-einkauf-brot",
  "seed-einkauf-tomaten",
  "seed-einkauf-spuelmittel",
] as const;

export type Umgebung = Record<string, string | undefined>;

/** Sollen Prüfdaten in den Seed? */
export function pruefdatenAktiv(env: Umgebung = process.env): boolean {
  const flag = String(env.HAUSBOARD_SEED_PRUEFDATEN ?? "").trim().toLowerCase();
  if (flag === "1" || flag === "true" || flag === "an" || flag === "ja") return true;
  if (flag === "0" || flag === "false" || flag === "aus" || flag === "nein") return false;
  if (env.TV_CHECK_DATABASE_URL) return true;
  if (env.HAUSBOARD_TV_CHECK === "1") return true;
  if (env.NODE_ENV === "production") return false;
  return true;
}

/** Heutiger Tag in Berlin als YYYY-MM-DD. */
export function berlinTodayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(now);
}

/** Addiert Tage auf einen YYYY-MM-DD-Schlüssel. */
export function addTage(dayKey: string, tage: number): string {
  const date = new Date(`${dayKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + tage);
  return date.toISOString().slice(0, 10);
}

export interface PruefKatalogTask {
  id: string;
  title: string;
  scope?: string;
  rhythm: { type: string };
}

/**
 * Erste ruhige Aufgaben-ID für den Tausch: gemeinsam, kein einmaliger Termin,
 * nicht im Außenbereich (Müll/Garten fallen raus, damit nichts Saisonales
 * gewählt wird).
 */
export function waehleTauschTask(
  tasks: readonly PruefKatalogTask[],
  ausgeschlossen: readonly string[] = [],
): PruefKatalogTask | null {
  const skip = new Set(ausgeschlossen);
  for (const task of tasks) {
    if (skip.has(task.id)) continue;
    if (task.scope === "private") continue;
    if (task.rhythm.type === "once") continue;
    if (/muell|müll|garten/i.test(task.id)) continue;
    return task;
  }
  return null;
}

export interface PruefEinkaufArtikel {
  id: string;
  name: string;
  quantity: string;
  category: string;
}

export const PRUEF_EINKAUF: readonly PruefEinkaufArtikel[] = [
  { id: PRUEF_SHOPPING_IDS[0], name: "Milch", quantity: "2 l", category: "Sonstiges" },
  { id: PRUEF_SHOPPING_IDS[1], name: "Brot", quantity: "1 Laib", category: "Sonstiges" },
  { id: PRUEF_SHOPPING_IDS[2], name: "Tomaten", quantity: "500 g", category: "Sonstiges" },
  { id: PRUEF_SHOPPING_IDS[3], name: "Spülmittel", quantity: "1", category: "Sonstiges" },
];

export interface PruefdatenPlan {
  handoverId: string;
  taskId: string | null;
  pauseId: string;
  startsOn: string;
  endsOn: string;
  einkauf: readonly PruefEinkaufArtikel[];
}

export function bauePruefdatenPlan(
  tasks: readonly PruefKatalogTask[],
  now: Date = new Date(),
): PruefdatenPlan {
  const today = berlinTodayKey(now);
  const task = waehleTauschTask(tasks, []);
  return {
    handoverId: PRUEF_TASK_HANDOVER_ID,
    taskId: task?.id ?? null,
    pauseId: PRUEF_PAUSE_ID,
    startsOn: today,
    endsOn: addTage(today, 3),
    einkauf: PRUEF_EINKAUF,
  };
}

type SeedClient = import("@prisma/client").PrismaClient;

export interface PruefdatenErgebnis {
  tausch: boolean;
  urlaub: boolean;
  einkauf: number;
}

/**
 * Legt die Prüfdaten an, soweit sie fehlen. Gibt zurück, was neu entstand.
 * Feste IDs: ein zweiter Lauf ändert nichts und zählt nichts.
 */
export async function seedPruefdaten(
  prisma: SeedClient,
  tasks: readonly PruefKatalogTask[],
  now: Date = new Date(),
): Promise<PruefdatenErgebnis> {
  const plan = bauePruefdatenPlan(tasks, now);
  const ergebnis: PruefdatenErgebnis = { tausch: false, urlaub: false, einkauf: 0 };

  const nico = await prisma.person.findFirst({ where: { id: "nico" }, select: { id: true } });
  const selina = await prisma.person.findFirst({ where: { id: "selina" }, select: { id: true } });
  const lukas = await prisma.person.findFirst({ where: { id: "lukas" }, select: { id: true } });

  if (plan.taskId && nico && selina) {
    const vorhanden = await prisma.taskHandover.findUnique({ where: { id: plan.handoverId } });
    if (!vorhanden) {
      const task = await prisma.task.findFirst({
        where: { id: plan.taskId },
        select: { id: true, title: true },
      });
      if (task) {
        // Die Aufgabe gehört für den Tausch Nico; nur setzen, wenn der Tausch
        // neu angelegt wird (kein Eingriff in bestehende Zuweisungen).
        await prisma.task.update({ where: { id: task.id }, data: { assigneeId: nico.id } });
        await prisma.taskHandover.create({
          data: {
            id: plan.handoverId,
            taskId: task.id,
            fromPersonId: nico.id,
            toPersonId: selina.id,
            status: "PENDING",
          },
        });
        ergebnis.tausch = true;
      }
    }
  }

  if (lukas) {
    const vorhanden = await prisma.personPause.findUnique({ where: { id: plan.pauseId } });
    if (!vorhanden) {
      await prisma.personPause.create({
        data: {
          id: plan.pauseId,
          personId: lukas.id,
          startsOn: plan.startsOn,
          endsOn: plan.endsOn,
          kind: "VACATION",
          note: "Prüfdaten",
        },
      });
      ergebnis.urlaub = true;
    }
  }

  for (const artikel of plan.einkauf) {
    const vorhanden = await prisma.shoppingItem.findUnique({ where: { id: artikel.id } });
    if (vorhanden) continue;
    await prisma.shoppingItem.create({
      data: {
        id: artikel.id,
        name: artikel.name,
        quantity: artikel.quantity,
        category: artikel.category,
        done: false,
        priority: false,
      },
    });
    ergebnis.einkauf += 1;
  }

  return ergebnis;
}
