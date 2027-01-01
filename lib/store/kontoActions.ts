"use server";

/**
 * W6 P12: Eigene Kontolöschung. Nur die angemeldete Haushaltsperson.
 * Entfernt Sitzungen, Push-Abos, Push-Einstellungen, Pausen, Passkeys, Code
 * und Foto; die Person bleibt für den Verlauf inaktiv als „Ehemalig“.
 * Die letzte aktive Admin-Person ist geschützt.
 */
import { redirect } from "next/navigation";
import { destroySession, requireFamily } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bestaetigungPasst, darfKontoLoeschen, geloeschtePersonDaten } from "./konto";

export type KontoLoeschenState = { ok: false; fehler: "bestaetigung" | "admin" | "allgemein" } | null;

export async function kontoloeschenAction(
  _previous: KontoLoeschenState,
  formData: FormData,
): Promise<KontoLoeschenState> {
  const viewer = await requireFamily();
  if (!bestaetigungPasst(formData.get("bestaetigung"))) {
    return { ok: false, fehler: "bestaetigung" };
  }

  const personId = viewer.personId;
  try {
    const person = await prisma.person.findUnique({
      where: { id: personId },
      select: { id: true, role: true, active: true },
    });
    if (!person) return { ok: false, fehler: "allgemein" };

    if (String(person.role).toUpperCase() === "ADMIN") {
      const andereAdmins = await prisma.person.count({
        where: {
          role: "ADMIN",
          active: true,
          deletedAt: null,
          id: { not: personId },
        },
      });
      if (!darfKontoLoeschen(person.role, andereAdmins)) {
        return { ok: false, fehler: "admin" };
      }
    }

    const daten = geloeschtePersonDaten();
    await prisma.$transaction([
      prisma.session.deleteMany({ where: { personId } }),
      prisma.pushSubscription.deleteMany({ where: { personId } }),
      prisma.pushPref.deleteMany({ where: { personId } }),
      prisma.personPause.deleteMany({ where: { personId } }),
      prisma.passkey.deleteMany({ where: { personId } }),
      prisma.person.update({
        where: { id: personId },
        data: {
          name: daten.name,
          active: daten.active,
          photo: daten.photo,
          codeHash: daten.codeHash,
          codeSetAt: daten.codeSetAt,
          avatarSeed: daten.avatarSeed,
          soundOn: daten.soundOn,
          deletedAt: daten.deletedAt,
        },
      }),
    ]);
  } catch {
    return { ok: false, fehler: "allgemein" };
  }

  await destroySession();
  redirect("/?abgemeldet=1");
}
