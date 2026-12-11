/**
 * Anmelden per Familien- oder Gast-Code, Abmelden und die Verwaltung für den
 * Admin. Jede Aktion prüft die Rolle serverseitig neu – nichts davon ist nur
 * in der Oberfläche versteckt.
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  GUEST_CODE_MS,
  clearAttempts,
  clientIp,
  createFamilySession,
  createGuestSession,
  destroyGuestSessions,
  destroySession,
  destroySessionsForPerson,
  getViewer,
  isIpLocked,
  noteFailure,
  requireAdmin,
} from "./auth";
import { generateCode, hashCode, isWellFormedCode, normalizeCode, verifyCode } from "./codes";
import { isGuestExpired, normalizeRole } from "./access";
import { prisma } from "./db";

export type CodeIssueResult =
  | { ok: true; name: string; code: string; hint?: string }
  | { ok: false; error: string };

function todayIso(): string {
  return new Date().toISOString();
}

/** Familien-Code oder Gast-Code eingeben. */
export async function enterCodeAction(formData: FormData): Promise<void> {
  const raw = formData.get("code");
  const code = normalizeCode(typeof raw === "string" ? raw : "");
  const ip = await clientIp();

  if (isIpLocked(ip)) redirect("/?fehler=gesperrt");
  if (!isWellFormedCode(code)) redirect("/?fehler=code");

  const people = await prisma.person.findMany({
    where: { active: true, codeHash: { not: null } },
  });
  // Wenige Personen: jede Code-Prüfung ist ein scrypt-Vergleich, kein Index.
  const match = people.find((person) => verifyCode(code, person.codeHash));
  if (match) {
    if (isGuestExpired(match.role, match.expiresAt)) redirect("/?fehler=code");
    clearAttempts(ip);
    await createFamilySession(match.id, normalizeRole(match.role));
    revalidatePath("/", "layout");
    // Eigene URL statt "/": sonst kann der Client-Router den bereits
    // gerenderten Begrüßungsbaum für dieselbe Adresse weiterverwenden.
    redirect("/?neu=1");
  }

  const guestCode = await prisma.guestCode.findFirst({
    where: { revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (guestCode && verifyCode(code, guestCode.codeHash)) {
    clearAttempts(ip);
    await createGuestSession(guestCode.id, guestCode.expiresAt);
    revalidatePath("/", "layout");
    redirect("/bereich/spiele");
  }

  const state = noteFailure(ip);
  redirect(state.lockedUntil > Date.now() ? "/?fehler=gesperrt" : "/?fehler=code");
}

/** Abmelden – überall erreichbar, löscht die Sitzung in der Datenbank. */
export async function logoutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  // Eigene URL, damit der Client die alte Kopfzeile nicht weiterverwendet.
  redirect("/?abgemeldet=1");
}

/** Admin: neuen Familien-Code für eine Person setzen. Einmalige Anzeige. */
export async function setPersonCodeAction(personId: string): Promise<CodeIssueResult> {
  await requireAdmin();
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) return { ok: false, error: "Person nicht gefunden." };

  const code = generateCode(5);
  await prisma.person.update({
    where: { id: person.id },
    data: { codeHash: hashCode(code), codeSetAt: new Date(todayIso()) },
  });
  // Neuer Code = alte Geräte dieser Person sind abgemeldet.
  await destroySessionsForPerson(person.id);
  revalidatePath("/verwaltung");
  revalidatePath("/", "layout");
  return { ok: true, name: person.name, code };
}

/** Admin: Person anlegen (Familie), inklusive erstem Code. */
export async function createPersonAction(name: string): Promise<CodeIssueResult> {
  await requireAdmin();
  const trimmed = name.trim();
  if (trimmed.length < 2) return { ok: false, error: "Bitte einen Namen mit mindestens zwei Zeichen." };
  if (trimmed.length > 40) return { ok: false, error: "Der Name ist zu lang." };

  const slug =
    trimmed
      .toLowerCase()
      .replace(/[äöüß]/g, (char) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[char] ?? char)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "person";
  let id = slug;
  let suffix = 2;
  while (await prisma.person.findUnique({ where: { id } })) {
    id = `${slug}-${suffix}`;
    suffix += 1;
  }

  const maxOrder = await prisma.person.aggregate({ _max: { rotationOrder: true } });
  const code = generateCode(5);
  await prisma.person.create({
    data: {
      id,
      name: trimmed,
      role: "FAMILY",
      rotationOrder: (maxOrder._max.rotationOrder ?? -1) + 1,
      active: true,
      codeHash: hashCode(code),
      codeSetAt: new Date(todayIso()),
    },
  });
  revalidatePath("/verwaltung");
  revalidatePath("/", "layout");
  return { ok: true, name: trimmed, code };
}

/** Admin: 18+-Freigabe für Abendspiele setzen oder entziehen. */
export async function setPersonAdultAction(
  personId: string,
  adult: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) return { ok: false, error: "Person nicht gefunden." };

  await prisma.person.update({ where: { id: person.id }, data: { adult } });
  revalidatePath("/verwaltung");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Admin: neuen Gast-Code erzeugen (6 Ziffern, 6 Stunden). */
export async function createGuestCodeAction(): Promise<CodeIssueResult> {
  await requireAdmin();
  await prisma.guestCode.updateMany({
    where: { revokedAt: null, expiresAt: { gt: new Date() } },
    data: { revokedAt: new Date() },
  });
  await destroyGuestSessions();

  const code = generateCode(6);
  const expiresAt = new Date(Date.now() + GUEST_CODE_MS);
  await prisma.guestCode.create({
    data: { codeHash: hashCode(code), expiresAt },
  });
  revalidatePath("/verwaltung");
  return {
    ok: true,
    name: "Gast",
    code,
    hint: `Gültig bis ${expiresAt.toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Berlin",
    })}`,
  };
}

/** Admin: Gast-Code sofort widerrufen – laufende Gast-Sitzungen fliegen raus. */
export async function revokeGuestCodeAction(): Promise<{ ok: boolean }> {
  await requireAdmin();
  await prisma.guestCode.updateMany({
    where: { revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await destroyGuestSessions();
  revalidatePath("/verwaltung");
  return { ok: true };
}

/** Admin: alle Sitzungen einer Person beenden ("überall abmelden"). */
export async function signOutPersonEverywhereAction(
  personId: string,
): Promise<{ ok: boolean }> {
  await requireAdmin();
  await destroySessionsForPerson(personId);
  revalidatePath("/verwaltung");
  return { ok: true };
}

/** Wer bin ich? Für die Kopfzeile, ohne Familien-Daten preiszugeben. */
export async function readerLabel(): Promise<string> {
  const viewer = await getViewer();
  if (!viewer) return "nicht angemeldet";
  return viewer.kind === "guest" ? "Gast" : viewer.name;
}

