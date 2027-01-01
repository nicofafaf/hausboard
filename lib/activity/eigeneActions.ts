"use server";

/**
 * W5 P2: Server-Actions für eigene Activity-Begriffe.
 * Hinzufügen: Haushalt (ADMIN und FAMILY). Löschen: nur ADMIN.
 * Der Server prüft Länge, Zeichen und Dopplungen selbst.
 */
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ladeEigeneBegriffe, pruefeEigenenBegriff } from "./eigene";

export interface EigenerBegriffErgebnis {
  ok: boolean;
  message: string;
}

function darfEintragen(rolle: string): boolean {
  return rolle === "ADMIN" || rolle === "FAMILY";
}

export async function addEigenerBegriffAction(
  _prev: EigenerBegriffErgebnis | null,
  formData: FormData,
): Promise<EigenerBegriffErgebnis> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || !darfEintragen(viewer.role)) {
    return { ok: false, message: "Nur die Familie trägt Begriffe ein." };
  }
  const vorhandene = await ladeEigeneBegriffe();
  const pruefung = pruefeEigenenBegriff(
    String(formData.get("begriff") ?? ""),
    vorhandene.map((eintrag) => eintrag.begriff),
  );
  if (!pruefung.ok) return { ok: false, message: pruefung.message };
  try {
    await prisma.activityEigenerBegriff.create({
      data: { begriff: pruefung.wert, createdById: viewer.personId },
    });
  } catch {
    return { ok: false, message: "Speichern hat nicht geklappt. Bitte nochmal." };
  }
  revalidatePath("/activity-begriffe");
  return { ok: true, message: `„${pruefung.wert}“ ist dabei.` };
}

export async function deleteEigenerBegriffAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || viewer.role !== "ADMIN") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await prisma.activityEigenerBegriff.deleteMany({ where: { id } });
  } catch {
    // Löschen darf ruhig scheitern; die Liste zeigt den Stand danach.
  }
  revalidatePath("/activity-begriffe");
}
