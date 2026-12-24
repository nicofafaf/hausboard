"use server";

import { revalidatePath } from "next/cache";
import { lastAdminError } from "../access";
import { requireAdmin } from "../auth";
import { prisma } from "../db";
import { publishChange } from "../events";
import { isSecurityUnlocked } from "../security/phrase";
import { parseCardName, parseCardRole, photoProblem } from "./personCard";

export type PersonCardResult = { ok: true } | { ok: false; error: string };

function refresh() {
  publishChange();
  revalidatePath("/verwalten");
  revalidatePath("/personen");
  revalidatePath("/", "layout");
}

/** Ein Blatt speichert: Name, Rolle, Foto. Codes werden hier nie gelesen. */
export async function savePersonCardAction(formData: FormData): Promise<PersonCardResult> {
  const viewer = await requireAdmin();
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: { id: true, name: true, role: true, active: true },
  });
  if (!person || !person.active) return { ok: false, error: "Diese Person gibt es nicht." };

  const parsedName = parseCardName(formData.get("name"));
  if (!parsedName.ok) return parsedName;

  const role = parseCardRole(formData.get("role"));
  if (!role) return { ok: false, error: "Die Rolle fehlt. Wähle eine Rolle." };

  const adminCount = await prisma.person.count({ where: { active: true, role: "ADMIN" } });
  const guard = lastAdminError({ targetRole: person.role, nextRole: role, adminCount });
  if (guard) return { ok: false, error: guard };

  if (role !== person.role && !(await isSecurityUnlocked(viewer.personId))) {
    return { ok: false, error: "Rolle ändern: erst die Sicherheitsphrase eingeben." };
  }

  const file = formData.get("photo");
  let photo: string | null | undefined;
  if (file instanceof File && file.size > 0) {
    const problem = photoProblem(file.type, file.size);
    if (problem) return { ok: false, error: problem };
    photo = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  } else if (formData.get("removePhoto") === "on") {
    photo = null;
  }

  await prisma.$transaction(async (tx) => {
    await tx.person.update({
      where: { id: person.id },
      data: {
        name: parsedName.name,
        role,
        ...(photo === undefined ? {} : { photo }),
      },
    });
    if (person.role !== role) {
      await tx.roleChange.create({
        data: {
          personId: person.id,
          fromRole: person.role,
          toRole: role,
          changedByPersonId: viewer.personId,
        },
      });
    }
  });

  refresh();
  return { ok: true };
}

/** Löschen nur mit Bestätigung; der letzte Admin bleibt. */
export async function deletePersonCardAction(formData: FormData): Promise<PersonCardResult> {
  const viewer = await requireAdmin();
  if (String(formData.get("bestaetigt") ?? "") !== "ja") {
    return { ok: false, error: "Löschen braucht eine Bestätigung." };
  }
  const personId = String(formData.get("personId") ?? "");
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) return { ok: false, error: "Diese Person gibt es nicht." };
  if (person.id === viewer.personId) {
    return { ok: false, error: "Die eigene Person löschst du nicht hier." };
  }

  const adminCount = await prisma.person.count({ where: { active: true, role: "ADMIN" } });
  const guard = lastAdminError({ targetRole: person.role, adminCount });
  if (guard) return { ok: false, error: guard };

  await prisma.person.update({
    where: { id: person.id },
    data: { active: false, deletedAt: new Date() },
  });
  await prisma.session.deleteMany({ where: { personId: person.id } });
  refresh();
  return { ok: true };
}
