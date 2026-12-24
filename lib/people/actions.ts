"use server";

import { revalidatePath } from "next/cache";
import { forbidden, redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import {
  GUEST_ACCESS_MS,
  guestEndFor,
  lastAdminError,
  normalizeRole,
} from "../access";
import { encodeAvatar, randomAvatar } from "../avatar";
import { generateCode, hashCode } from "../codes";
import { prisma } from "../db";
import { publishChange } from "../events";
import { isSecurityUnlocked } from "../security/phrase";

function refresh() {
  publishChange();
  revalidatePath("/personen");
  revalidatePath("/verwaltung");
  revalidatePath("/", "layout");
}

function back(params: string): never {
  redirect(`/personen?${params}`);
}

function nameToId(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[äöüß]/g, (char) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[char] ?? char)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gast"
  );
}

export type GuestIssueResult =
  | { ok: true; name: string; code: string; expiresAt: string }
  | { ok: false; error: string };

/** Gast anlegen: Name, optional Foto, Dauer. Code und Ablauf kommen zurück. */
export async function createGuestAction(formData: FormData): Promise<GuestIssueResult> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Der Name braucht mindestens zwei Zeichen. Gib einen längeren Namen ein." };
  if (name.length > 40) return { ok: false, error: "Der Name ist zu lang. Nutze höchstens 40 Zeichen." };

  const days = Number(formData.get("days") ?? 1);
  const expiresAt = new Date(guestEndFor(days));

  let photo: string | null = null;
  const file = formData.get("photo");
  if (file instanceof File && file.size > 0) {
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      return { ok: false, error: "Das Foto muss ein Bild sein." };
    }
    if (file.size > 300_000) return { ok: false, error: "Das Foto ist zu groß (max. 300 KB)." };
    photo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }

  const base = nameToId(name);
  let id = base;
  let suffix = 2;
  while (await prisma.person.findUnique({ where: { id } })) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }

  const code = generateCode(5);
  await prisma.person.create({
    data: {
      id,
      name,
      role: "GUEST",
      rotationOrder: null,
      active: true,
      canConfirm: false,
      earnsPoints: false,
      getsReminders: false,
      expiresAt,
      photo,
      avatarSeed: encodeAvatar(randomAvatar()),
      codeHash: hashCode(code),
      codeSetAt: new Date(),
    },
  });
  refresh();
  return { ok: true, name, code, expiresAt: expiresAt.toISOString() };
}

/** „Gast ist gegangen“: Zugang sofort beenden, Sitzungen löschen. */
export async function endGuestAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person || person.role !== "GUEST") back("fehler=Gast");

  await prisma.person.update({
    where: { id: person.id },
    data: { expiresAt: new Date() },
  });
  await prisma.session.deleteMany({ where: { personId: person.id } });
  refresh();
  back("ok=gegangen");
}

/** Rolle und die drei Schalter einer Person speichern. Nur Admin. */
export async function updatePersonAccessAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const role = normalizeRole(String(formData.get("role") ?? ""));
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person || !person.active) back("fehler=Person");
  if (person.role !== role && !(await isSecurityUnlocked(viewer.personId))) forbidden();

  const adminCount = await prisma.person.count({
    where: { active: true, role: "ADMIN" },
  });
  const guard = lastAdminError({ targetRole: person.role, nextRole: role, adminCount });
  if (guard) back(`fehler=${encodeURIComponent(guard)}`);

  const household = role === "ADMIN";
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
  const viewer = await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) back("fehler=Person");

  const adminCount = await prisma.person.count({
    where: { active: true, role: "ADMIN" },
  });
  const guard = lastAdminError({ targetRole: person.role, adminCount });
  if (guard) back(`fehler=${encodeURIComponent(guard)}`);

  // Der Code bleibt für ein spätes Zurückholen erhalten. Inaktiv heißt:
  // niemand kommt damit herein. Nach 30 Tagen verfällt er im Papierkorb.
  await prisma.person.update({
    where: { id: person.id },
    data: { active: false, deletedAt: new Date() },
  });
  await prisma.session.deleteMany({ where: { personId: person.id } });
  refresh();
  back("ok=geloescht");
}
