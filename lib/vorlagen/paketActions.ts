"use server";

/**
 * W5 P13: Aufgaben-Paket mit einem Tipp einfügen. Nur der Haushalt, feste
 * Aufgabenkennungen und eine Dopplungsprüfung über Kennung und Titel sorgen
 * dafür, dass zweimaliges Einfügen nichts doppelt anlegt.
 */
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { isHousehold } from "@/lib/access";
import { prisma } from "@/lib/db";
import {
  fehlendeAufgaben,
  findePaket,
  naechsteFrei,
  schluesselFuerImport,
  type PaketStand,
} from "./pakete";
import { ladePaketStand, speicherePaketStand } from "./paketeStore";

export interface PaketImportErgebnis {
  ok: boolean;
  paketKey: string;
  eingefuegt: number;
  vorhanden: number;
  meldung: string;
}

export async function paketEinfuegenAction(
  _prev: PaketImportErgebnis | null,
  formData: FormData,
): Promise<PaketImportErgebnis> {
  const paketKey = String(formData.get("paket") ?? "");
  const leer = (meldung: string): PaketImportErgebnis => ({
    ok: false,
    paketKey,
    eingefuegt: 0,
    vorhanden: 0,
    meldung,
  });

  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || !isHousehold(viewer)) {
    return leer("Nur für den Haushalt.");
  }
  const paket = findePaket(paketKey);
  if (!paket) return leer("Dieses Paket gibt es nicht.");

  try {
    const stand = await ladePaketStand();
    const bisher = stand.pakete[paket.key] ?? [];
    const vorhandeneTasks = await prisma.task.findMany({
      where: { OR: [{ title: { in: paket.aufgaben.map((task) => task.title) } }] },
      select: { id: true, title: true, areaId: true, sortOrder: true },
    });
    const vorhandeneTitel = vorhandeneTasks.map((task) => `${task.title}|${task.areaId}`);
    const vorhandeneSchluessel = [...bisher, ...vorhandeneTasks.map((task) => task.id)];
    const offen = fehlendeAufgaben(paket, vorhandeneSchluessel, vorhandeneTitel);

    let sortierung = naechsteFrei(vorhandeneTasks.map((task) => task.sortOrder ?? 0));
    let eingefuegt = 0;
    for (const task of offen) {
      const id = schluesselFuerImport(paket.key, task.key);
      const schonDa = await prisma.task.findUnique({ where: { id }, select: { id: true } });
      if (schonDa) continue;
      const area = await prisma.area.findUnique({ where: { id: task.areaId }, select: { id: true } });
      const areaId = area?.id ?? (await prisma.area.findFirst({ select: { id: true } }))?.id;
      if (!areaId) continue;
      await prisma.task.create({
        data: {
          id,
          areaId,
          scope: "SHARED",
          title: task.title,
          details: `ca. ${task.minutes} Min${task.photo ? " · Beweisfoto" : ""}`,
          points: task.points,
          mandatory: true,
          rhythm: task.rhythm.type,
          monthsCsv: null,
          seasonFrom: null,
          seasonTo: null,
          cadence: null,
          dueOn: null,
          sortOrder: sortierung,
        },
      });
      sortierung += 1;
      eingefuegt += 1;
      if (!bisher.includes(id)) bisher.push(id);
    }

    const next: PaketStand = {
      pakete: { ...stand.pakete, [paket.key]: bisher },
      updatedAt: new Date().toISOString(),
    };
    await speicherePaketStand(next);

    revalidatePath("/vorlagen");
    revalidatePath("/tag");
    revalidatePath("/haus");
    revalidatePath("/tv");

    const vorhanden = paket.aufgaben.length - eingefuegt;
    return {
      ok: true,
      paketKey: paket.key,
      eingefuegt,
      vorhanden,
      meldung: eingefuegt > 0 ? `${eingefuegt} ${eingefuegt === 1 ? "Aufgabe" : "Aufgaben"} eingefügt.` : "Schon vorhanden.",
    };
  } catch {
    return leer("Einfügen hat nicht geklappt.");
  }
}
