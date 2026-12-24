"use server";

import { revalidatePath } from "next/cache";
import { getViewer, requireFamily } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  checkSecurityPhrase,
  clearSecurityUnlock,
  normalizePhrase,
  resetSecurityPhraseWithRecovery,
  setSecurityPhrase,
  validatePhrase,
} from "./phrase";

export type PhraseState =
  | { ok: true; recoveryCode: string }
  | { ok: false; error: string }
  | null;

/** Eigenes Sicherheitswort setzen oder ändern. Der Notfall-Code erscheint genau einmal. */
export async function setSecurityPhraseAction(
  _previous: PhraseState,
  formData: FormData,
): Promise<PhraseState> {
  const viewer = await requireFamily();
  const phrase = normalizePhrase(formData.get("phrase"));
  const repeat = normalizePhrase(formData.get("repeat"));
  const current = normalizePhrase(formData.get("currentPhrase"));

  const invalid = validatePhrase(phrase);
  if (invalid) return { ok: false, error: invalid };
  if (phrase !== repeat) return { ok: false, error: "Die beiden Eingaben stimmen nicht überein." };

  const me = await prisma.person.findUnique({
    where: { id: viewer.personId },
    select: { securityPhraseHash: true },
  });
  if (me?.securityPhraseHash) {
    if (!current) return { ok: false, error: "Das bisherige Sicherheitswort fehlt. Gib es ein." };
    const check = await checkSecurityPhrase(viewer.personId, current);
    if (!check.ok) {
      return {
        ok: false,
        error:
          check.reason === "locked"
            ? "Zu viele Versuche. Warte eine Minute und versuche es erneut."
            : `Das bisherige Sicherheitswort stimmt nicht. Noch ${check.remaining} Versuche.`,
      };
    }
  }

  const recoveryCode = await setSecurityPhrase(viewer.personId, phrase);
  await clearSecurityUnlock();
  revalidatePath("/einstellungen");
  return { ok: true, recoveryCode };
}

export type RecoveryState =
  | { ok: true; recoveryCode: string }
  | { ok: false; error: string }
  | null;

/** Notfall-Code einlösen: setzt ein neues Sicherheitswort und erzeugt einen neuen Code. */
export async function resetSecurityPhraseAction(
  _previous: RecoveryState,
  formData: FormData,
): Promise<RecoveryState> {
  const viewer = await requireFamily();
  const recovery = normalizePhrase(formData.get("recoveryCode"));
  const phrase = normalizePhrase(formData.get("phrase"));
  const repeat = normalizePhrase(formData.get("repeat"));
  const invalid = validatePhrase(phrase);
  if (invalid) return { ok: false, error: invalid };
  if (phrase !== repeat) return { ok: false, error: "Die beiden Eingaben stimmen nicht überein." };
  if (!recovery) return { ok: false, error: "Der Notfall-Code fehlt. Gib ihn ein." };

  const result = await resetSecurityPhraseWithRecovery(viewer.personId, recovery, phrase);
  if (result === "locked") return { ok: false, error: "Zu viele Versuche. Warte eine Minute und versuche es erneut." };
  if (result === "wrong") return { ok: false, error: "Der Notfall-Code stimmt nicht." };

  const recoveryCode = await setSecurityPhrase(viewer.personId, phrase);
  await clearSecurityUnlock();
  revalidatePath("/einstellungen");
  return { ok: true, recoveryCode };
}

/** Einen eigenen Passkey löschen. */
export async function deletePasskeyAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.passkey.deleteMany({ where: { id, personId: viewer.personId } });
  revalidatePath("/einstellungen");
}

/** Ein einzelnes Gerät abmelden. Nur Sitzungen der eigenen Person. */
export async function signOutDeviceAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.session.deleteMany({ where: { id, personId: viewer.personId } });
  revalidatePath("/einstellungen");
}
