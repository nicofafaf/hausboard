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
import { LOGIN_ERRORS } from "./login/messages";
import { needsOnboarding } from "./login/people";
import { parseAvatarSeed, encodeAvatar } from "./avatar";
import { applyProfileAvatar, validateProfileName } from "./onboarding/profile";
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

export type LoginResult =
  | { ok: true; href: string; name: string }
  | { ok: false; error: string };

/**
 * Familien-Code oder Gast-Code eingeben. Die Oberfläche bekommt ein Ergebnis
 * und wechselt nach Erfolg direkt in den Start (kein Formular-Redirect).
 * Server prüft weiter Code, Sperre, Ablauf und Rolle.
 */
export async function enterCodeAction(
  _prev: LoginResult | null,
  formData: FormData,
): Promise<LoginResult> {
  const raw = formData.get("code");
  const code = normalizeCode(typeof raw === "string" ? raw : "");
  const ip = await clientIp();
  const headerList = await headers();
  const userAgent = headerList.get("user-agent") ?? undefined;

  if (isIpLocked(ip)) return { ok: false, error: LOGIN_ERRORS.locked };
  if (!isWellFormedCode(code)) return { ok: false, error: LOGIN_ERRORS.wrong };

  try {
    const selectedRaw = formData.get("personId");
    const selectedId = typeof selectedRaw === "string" ? selectedRaw.trim().slice(0, 80) : "";
    const people = await prisma.person.findMany({
      where: {
        active: true,
        deletedAt: null,
        codeHash: { not: null },
        ...(selectedId ? { id: selectedId } : {}),
      },
    });
    // Wenige Personen: jede Code-Prüfung ist ein scrypt-Vergleich, kein Index.
    const match = people.find((person) => verifyCode(code, person.codeHash));
    if (match && !isGuestExpired(match.role, match.expiresAt)) {
      clearAttempts(ip);
      await createFamilySession(match.id, normalizeRole(match.role), {
        remember: formData.get("remember") === "on",
        deviceName: deviceNameFromAgent(userAgent),
        userAgent,
      });
      revalidatePath("/", "layout");
      const href = needsOnboarding(match.role, match.profileDoneAt)
        ? "/willkommen"
        : "/?neu=1";
      return { ok: true, href, name: match.name };
    }
  } catch {
    return { ok: false, error: LOGIN_ERRORS.generic };
  }

  const state = noteFailure(ip);
  return {
    ok: false,
    error: state.lockedUntil > Date.now() ? LOGIN_ERRORS.locked : LOGIN_ERRORS.wrong,
  };
}

export type ProfileSaveResult =
  | { ok: true; href: string }
  | { ok: false; error: string };

/** Profil beim ersten Start: Name, Gesicht und Farbe in einem Zug speichern. */
export async function saveProfileAction(
  _prev: ProfileSaveResult | null,
  formData: FormData,
): Promise<ProfileSaveResult> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || viewer.role === "TV") {
    return { ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." };
  }
  const nameResult = validateProfileName(String(formData.get("name") ?? viewer.name));
  if (!nameResult.ok || !nameResult.name) {
    return { ok: false, error: nameResult.error ?? "Der Name fehlt. Gib einen Namen ein." };
  }
  const face = Number(formData.get("face"));
  const colorId = String(formData.get("color") ?? "");
  try {
    const person = await prisma.person.findUnique({ where: { id: viewer.personId } });
    if (!person) return { ok: false, error: "Dein Profil fehlt. Melde dich neu an." };
    const base = parseAvatarSeed(person.avatarSeed);
    const seed = encodeAvatar(applyProfileAvatar(base, face, colorId));
    await prisma.person.update({
      where: { id: person.id },
      data: { name: nameResult.name, avatarSeed: seed, profileDoneAt: new Date() },
    });
    revalidatePath("/", "layout");
    return { ok: true, href: "/?neu=1" };
  } catch {
    return { ok: false, error: "Das Profil wurde nicht gespeichert. Versuche es erneut." };
  }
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
    return { ok: false, error: "Das Sicherheitswort fehlt. Gib es ein." };
  }
  const person = await prisma.person.findUnique({ where: { id: personId } });
  if (!person) return { ok: false, error: "Die Person fehlt. Lade die Seite neu." };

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
  if (trimmed.length < 2) return { ok: false, error: "Der Name braucht mindestens zwei Zeichen. Gib einen längeren Namen ein." };
  if (trimmed.length > 40) return { ok: false, error: "Der Name ist zu lang. Nutze höchstens 40 Zeichen." };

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
  if (!person) return { ok: false, error: "Die Person fehlt. Lade die Seite neu." };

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

