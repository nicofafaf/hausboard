/**
 * Seed: lädt data/tasks.json idempotent in die Datenbank.
 * Personen/Bereiche/Aufgaben werden über ihre stabilen IDs geupsertet,
 * Besitzer-Zuordnungen neu gesetzt. Erledigungen und Pausen bleiben unberührt.
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FLOOR_ORDER,
  PRIVATE_TASK_OWNER_OVERRIDES,
  type Catalog,
  type CatalogRhythm,
} from "../lib/catalog";
import { generateCode, hashCode } from "../lib/codes";
import { rulePoints } from "../lib/pointsRules";
import { pruefdatenAktiv, seedPruefdaten } from "../lib/seed/pruefdaten";

const prisma = new PrismaClient();

function loadCatalog(): Catalog {
  const file = join(process.cwd(), "data", "tasks.json");
  return JSON.parse(readFileSync(file, "utf8")) as Catalog;
}

function rhythmColumns(rhythm: CatalogRhythm) {
  return {
    rhythm: rhythm.type,
    monthsCsv: rhythm.months && rhythm.months.length > 0 ? rhythm.months.join(",") : null,
    seasonFrom: rhythm.from ?? null,
    seasonTo: rhythm.to ?? null,
    cadence: rhythm.cadence ?? null,
  };
}

function normalizeRole(role: string): string {
  const upper = role.toUpperCase();
  return upper === "ADMIN" || upper === "GUEST" ? upper : "FAMILY";
}

async function main() {
  const catalog = loadCatalog();

  // 1. Personen -------------------------------------------------------------
  for (const [index, person] of catalog.people.entries()) {
    const data = {
      name: person.name,
      role: normalizeRole(person.role),
      rotationOrder: index,
      active: true,
    };
    await prisma.person.upsert({
      where: { id: person.id },
      update: data,
      create: { id: person.id, ...data },
    });
  }

  // 2. Bereiche -------------------------------------------------------------
  for (const [index, area] of catalog.areas.entries()) {
    const data = {
      name: area.name,
      floor: area.floor,
      floorOrder: FLOOR_ORDER[area.floor] ?? 99,
      type: area.type === "private" ? "PRIVATE" : "SHARED",
      sortOrder: index,
    };
    await prisma.area.upsert({
      where: { id: area.id },
      update: data,
      create: { id: area.id, ...data },
    });

    await prisma.areaOwner.deleteMany({ where: { areaId: area.id } });
    for (const personId of area.owner ?? []) {
      await prisma.areaOwner.create({ data: { areaId: area.id, personId } });
    }
  }

  // 3. Aufgaben -------------------------------------------------------------
  for (const [index, task] of catalog.tasks.entries()) {
    const data = {
      areaId: task.area,
      scope: task.scope === "private" ? "PRIVATE" : "SHARED",
      title: task.title,
      details: task.details ?? null,
      points: rulePoints(task.scope, task.rhythm.type, task.points),
      mandatory: task.mandatory ?? true,
      sortOrder: index,
      ...rhythmColumns(task.rhythm),
    };
    await prisma.task.upsert({
      where: { id: task.id },
      update: data,
      create: { id: task.id, ...data },
    });

    // Ausnahme-Zuordnung (siehe lib/catalog.ts): private Flur-Aufgaben
    // gehören Selina und Nico, obwohl der Bereich gemeinsam ist.
    await prisma.taskOwner.deleteMany({ where: { taskId: task.id } });
    const overrideOwners = PRIVATE_TASK_OWNER_OVERRIDES[task.id] ?? [];
    for (const personId of overrideOwners) {
      await prisma.taskOwner.create({ data: { taskId: task.id, personId } });
    }
  }

  // 4. Familien-Codes -------------------------------------------------------
  // Nur beim ersten Mal: Wer noch keinen Hash hat, bekommt einen Code. Der
  // Klartext wird ausschließlich hier ausgegeben, gespeichert wird der Hash.
  const everyone = await prisma.person.findMany({ orderBy: { rotationOrder: "asc" } });
  const fresh: { name: string; code: string }[] = [];
  for (const person of everyone) {
    if (person.codeHash) continue;
    const code = generateCode(5);
    await prisma.person.update({
      where: { id: person.id },
      data: { codeHash: hashCode(code), codeSetAt: new Date() },
    });
    fresh.push({ name: person.name, code });
  }

  if (fresh.length > 0) {
    console.log("Familien-Codes – jetzt notieren, gespeichert ist nur der Hash:");
    for (const entry of fresh) console.log(`  ${entry.name}: ${entry.code}`);
    console.log("Neu setzen (einmalige Anzeige): /verwaltung als Admin.");
  }

  // 5. Prüfdaten für Tausch, Urlaub und Einkauf (W6 P3) ----------------------
  // Feste IDs, nur anlegen wenn sie fehlen. Schalter siehe lib/seed/pruefdaten.ts.
  if (pruefdatenAktiv()) {
    const ergebnis = await seedPruefdaten(prisma, catalog.tasks);
    if (ergebnis.tausch || ergebnis.urlaub || ergebnis.einkauf > 0 || ergebnis.foto) {
      console.log(
        `Prüfdaten angelegt: Tausch ${ergebnis.tausch ? "ja" : "nein"}, Urlaub ${ergebnis.urlaub ? "ja" : "nein"}, Einkauf ${ergebnis.einkauf} Artikel, Foto ${ergebnis.foto ? "ja" : "nein"}.`,
      );
    }
  }

  const [people, areas, tasks] = await Promise.all([
    prisma.person.count(),
    prisma.area.count(),
    prisma.task.count(),
  ]);
  console.log(`HausBoard-Seed fertig: ${people} Personen, ${areas} Bereiche, ${tasks} Aufgaben.`);
}

main()
  .catch((error) => {
    console.error("Seed fehlgeschlagen:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
