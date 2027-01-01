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

/** W7 P3: kleine Test-Person für das Foto in der TV-Diashow. */
export const PRUEF_FOTO_PERSON_ID = "selina";

/** Kleines Testbild in der Palette (64×64, Messing auf Dunkel) als Daten-URL. */
export const PRUEF_FOTO_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAACXBIWXMAAAsTAAALEwEAmpwYAAACUUlEQVR42u3aOU8CURAHcHoD7q4hLtfCiouNsVFsPUpjtDBW0glYeiUeeLSGqIlQqJUmVmrp0XhUauGnGhmSTcxGJcK+Nw+d4p+YQID3c9k384ZAR1CD/5wAAzAAAzAAAzAAAzAAAzAAAwhLsFOD4YEwFGdjcLCShOtyLzyfOvB2nqkH/74qp+uP4XOytecGQ38AwLYMWMrF4b7qwPtF369yV3FgMZeAVO012g4gFjFgp5iA17PMrxfuDb7GVsGCaMRoD4CpMROeTp2WF+7N44kDk2Pd6gJ0ajrsLli+L9yb7dqVhe+lFECXoUN1wxa+eDfVdbv+nkoA4H9D5uLdHJds0HSdHkDGZf9d8OZICjA9bpIt3s3kqEkDEDENeDh2yAFwx2lli2waAPd56sW7KeUtuQBYnflR5PgV/Cw9Vpc8ACxvVVm8GyybpQBgk4J1umoA2G9g0yUcALs61RbvZqg/LB4A21VVAQozUfEAB6spZQH2l5PiAfDgQlWAy720eAARra5fwcJMOIBK+783L7XPxgD8FSC+CYo+xSW/CTbaBikBpGyDjQohSoD8TEw8QLZBKUwJMCijFMZm6PaHZogK4KbS29Q0qal2GFtP1QAW5+JqHIhQAOD+n0wYco/E8ERWFYDN+YT8M0Gz++tDUdkAODIjORTF4KyOGmBixKQdjGx7TodlApTmLfrJEJ7DHX6qDmUBVNZsCGm6QsPRdVsawNFaSp3h6OchqR+zukbByz6k2nicfyTFAAzAAAzAAAzAAAzAAAzAAAzAAAzQVvkAN5UpDkb586oAAAAASUVORK5CYII=";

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
  /** W7 P3: Testbild für die TV-Diashow neu gesetzt. */
  foto: boolean;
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
  const ergebnis: PruefdatenErgebnis = { tausch: false, urlaub: false, einkauf: 0, foto: false };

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

  // W7 P3: Testbild für die TV-Diashow, nur wenn die Person noch keins hat.
  const fotoPerson = await prisma.person.findFirst({
    where: { id: PRUEF_FOTO_PERSON_ID },
    select: { id: true, photo: true },
  });
  if (fotoPerson && !fotoPerson.photo) {
    await prisma.person.update({
      where: { id: fotoPerson.id },
      data: { photo: PRUEF_FOTO_DATA_URL },
    });
    ergebnis.foto = true;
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
