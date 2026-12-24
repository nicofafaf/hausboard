"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { destroySessionsForPerson, requireFamily } from "@/lib/auth";
import { hashCode } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { isSecurityUnlocked } from "@/lib/security/phrase";
import { planCodeChange, type CodeChangeState } from "./codeChange";

/**
 * Setzt einen selbst gewählten Code. Geprüft wird serverseitig; gespeichert
 * wird nur der Hash. Wer den eigenen Code ändert, bleibt angemeldet; wer als
 * Admin einen fremden Code setzt, meldet die Geräte dieser Person ab.
 */
export async function changePersonCodeAction(
  _previous: CodeChangeState,
  formData: FormData,
): Promise<CodeChangeState> {
  const viewer = await requireFamily();

  const personId = String(formData.get("personId") ?? "").trim();
  const oldCode = String(formData.get("oldCode") ?? "");
  const newCode = String(formData.get("newCode") ?? "");
  const repeat = String(formData.get("repeat") ?? "");

  if (!personId) return { ok: false, error: "Die Person fehlt. Lade die Seite neu." };

  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person || !person.active) return { ok: false, error: "Die Person fehlt. Lade die Seite neu." };

  const plan = planCodeChange({
    viewerRole: viewer.role,
    viewerId: viewer.personId,
    targetId: person.id,
    storedHash: person.codeHash,
    oldCode,
    newCode,
    repeat,
  });

  if (!plan.ok) return plan;
  if (person.id !== viewer.personId && !(await isSecurityUnlocked(viewer.personId))) {
    forbidden();
  }

  await prisma.person.update({
    where: { id: person.id },
    data: { codeHash: hashCode(plan.code), codeSetAt: new Date() },
  });

  if (person.id !== viewer.personId) {
    await destroySessionsForPerson(person.id);
  }

  revalidatePath("/verwaltung");
  revalidatePath("/personen");
  revalidatePath("/einstellungen");
  revalidatePath("/", "layout");

  return { ok: true, name: person.name };
}
