/**
 * Anmelden per Familien- oder Gast-Code, Abmelden und die Verwaltung für den
 * Admin. Jede Aktion prüft die Rolle serverseitig neu – nichts davon ist nur
 * in der Oberfläche versteckt.
 */
"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  clearAttempts,
  clientIp,
  createFamilySession,
  destroyAllOwnSessions,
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
import { deviceNameFromAgent } from "./security/device";
import { isSecurityUnlocked } from "./security/phrase";
import { destroyTvDevice } from "./tv/device";
import { deletePushSubscriptionsForPerson } from "./push/abo";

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
  const headerList = await headers();
  const userAgent = headerList.get("user-agent") ?? undefined;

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
    await createFamilySession(match.id, normalizeRole(match.role), {
      remember: formData.get("remember") === "on",
      deviceName: deviceNameFromAgent(userAgent),
      userAgent,
    });
    revalidatePath("/", "layout");
    // Eigene URL statt "/": sonst kann der Client-Router den bereits
    // gerenderten Begrüßungsbaum für dieselbe Adresse weiterverwenden.
    redirect("/?neu=1");
  }

  const state = noteFailure(ip);
  redirect(state.lockedUntil > Date.now() ? "/?fehler=gesperrt" : "/?fehler=code");
}

/** Abmelden – überall erreichbar, löscht die Sitzung in der Datenbank. */
export async function logoutAction(): Promise<void> {
  const viewer = await getViewer();
  await destroySession();
  // Abo beim Abmelden löschen: nach dem Abmelden kommt nichts mehr aufs Gerät.
  if (viewer?.kind === "family") {
    await deletePushSubscriptionsForPerson(viewer.personId).catch(() => undefined);
  }
  revalidatePath("/", "layout");
  // Eigene URL, damit der Client die alte Kopfzeile nicht weiterverwendet.
  redirect("/?abgemeldet=1");
}

/** Alle Geräte dieser Person abmelden, auch das hier. */
export async function logoutAllAction(): Promise<void> {
  const viewer = await getViewer();
  if (viewer?.kind === "family") {
    await deletePushSubscriptionsForPerson(viewer.personId).catch(() => undefined);
    await destroyAllOwnSessions(viewer.personId);
  } else {
    await destroySession();
  }
  revalidatePath("/", "layout");
  redirect("/?abgemeldet=1");
}

/** TV abmelden: gekoppeltes Gerät und Sitzung löschen, zurück zum Anmeldebild. */
export async function logoutTvAction(): Promise<void> {
  await destroyTvDevice();
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/tv");
}

/** Admin: neuen Familien-Code für eine Person setzen. Einmalige Anzeige. */
export async function setPersonCodeAction(personId: string): Promise<CodeIssueResult> {
  const viewer = await requireAdmin();
  if (!(await isSecurityUnlocked(viewer.personId))) {
    return { ok: false, error: "Bitte zuerst das Sicherheitswort eingeben." };
  }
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

