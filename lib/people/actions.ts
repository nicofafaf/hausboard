"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { GUEST_ACCESS_MS, lastAdminError, normalizeRole } from "../access";
import { prisma } from "../db";
import { publishChange } from "../events";

function refresh() {
  publishChange();
  revalidatePath("/personen");
  revalidatePath("/verwaltung");
  revalidatePath("/", "layout");
}

function back(params: string): never {
  redirect(`/personen?${params}`);
}

/** Rolle und die drei Schalter einer Person speichern. Nur Admin. */
export async function updatePersonAccessAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const role = normalizeRole(String(formData.get("role") ?? ""));
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person || !person.active) back("fehler=Person");

  const adminCount = await prisma.person.count({
    where: { active: true, role: "ADMIN" },
  });
  const guard = lastAdminError({ targetRole: person.role, nextRole: role, adminCount });
  if (guard) back(`fehler=${encodeURIComponent(guard)}`);

  const household = role === "ADMIN" || role === "FAMILY";
  const canConfirm = household && formData.get("canConfirm") === "on";
  const earnsPoints = household && formData.get("earnsPoints") === "on";
  const getsReminders = household && formData.get("getsReminders") === "on";
  const expiresAt =
    role === "GUEST"
      ? person.expiresAt && person.expiresAt.getTime() > Date.now()
        ? person.expiresAt
        : new Date(Date.now() + GUEST_ACCESS_MS)
      : null;

  await prisma.person.update({
    where: { id: person.id },
    data: { role, canConfirm, earnsPoints, getsReminders, expiresAt },
  });

  if (person.role !== role) {
    await prisma.roleChange.create({
      data: {
        personId: person.id,
        fromRole: person.role,
        toRole: role,
        changedByPersonId: viewer.personId,
      },
    });
  }

  refresh();
  back("ok=1");
}

/** Gast um 24 Stunden verlängern. Nur Admin. */
export async function extendGuestAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person || person.role !== "GUEST") back("fehler=Gast");

  await prisma.person.update({
    where: { id: person.id },
    data: { active: true, expiresAt: new Date(Date.now() + GUEST_ACCESS_MS) },
  });
  refresh();
  back("ok=verlaengert");
}

/**
 * Person löschen: weich, damit Verlauf und Punkte erhalten bleiben.
 * Der letzte Admin bleibt.
 */
export async function deletePersonAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) back("fehler=Person");

  const adminCount = await prisma.person.count({
    where: { active: true, role: "ADMIN" },
  });
  const guard = lastAdminError({ targetRole: person.role, adminCount });
  if (guard) back(`fehler=${encodeURIComponent(guard)}`);

  await prisma.person.update({
    where: { id: person.id },
    data: { active: false, codeHash: null, codeSetAt: null },
  });
  await prisma.session.deleteMany({ where: { personId: person.id } });
  refresh();
  back("ok=geloescht");
}
