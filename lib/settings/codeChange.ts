/**
 * Code ändern: Regeln für einen neuen Familien-Code.
 *
 * Reine Prüfung, ohne Datenbank – so lässt sich jede Regel testen. Die
 * Server-Action liest Person und Rolle, ruft `planCodeChange` auf und schreibt
 * nur den Hash.
 */
import { isWellFormedCode, verifyCode } from "@/lib/codes";

export type CodeViewerRole = "ADMIN" | "FAMILY" | "FRIEND" | "GUEST" | "TV";

export interface CodeChangeInput {
  viewerRole: CodeViewerRole;
  viewerId: string;
  targetId: string;
  /** Gespeicherter Hash der Zielperson; null = noch kein Code. */
  storedHash: string | null;
  oldCode: string;
  newCode: string;
  repeat: string;
}

export type CodeChangePlan = { ok: true; code: string } | { ok: false; error: string };

/** Codes, die jeder zuerst probiert. */
const TOO_EASY = new Set(["0000", "1234"]);

function isWeak(code: string): boolean {
  if (TOO_EASY.has(code)) return true;
  // 1111, 2222 … und 1234, 12345, 123456.
  if (/^(\d)\1+$/.test(code)) return true;
  if (/^123456?$/.test(code)) return true;
  return false;
}

/**
 * Prüft Reihenfolge und Rollen:
 * - Admin darf jeden Code ohne alten Code ändern.
 * - Alle anderen nur den eigenen und nur mit richtigem alten Code.
 * - 4 bis 6 Ziffern, 0000 und 1234 werden mit Grund abgelehnt.
 */
export function planCodeChange(input: CodeChangeInput): CodeChangePlan {
  const newCode = input.newCode.trim();
  const repeat = input.repeat.trim();
  const oldCode = input.oldCode.trim();

  if (input.viewerRole === "GUEST") {
    return { ok: false, error: "Gäste können keinen Code ändern." };
  }

  if (input.viewerRole !== "ADMIN" && input.targetId !== input.viewerId) {
    return { ok: false, error: "Du kannst nur deinen eigenen Code ändern." };
  }

  if (!isWellFormedCode(newCode)) {
    return { ok: false, error: "Der Code braucht 4 bis 6 Ziffern. Nutze nur Zahlen." };
  }

  if (isWeak(newCode)) {
    return {
      ok: false,
      error: `${newCode} ist zu leicht zu erraten. Wähle einen anderen Code.`,
    };
  }

  if (newCode !== repeat) {
    return { ok: false, error: "Die beiden neuen Codes stimmen nicht überein." };
  }

  if (input.viewerRole !== "ADMIN") {
    if (!oldCode) {
      return { ok: false, error: "Der alte Code fehlt. Gib ihn ein." };
    }
    if (!verifyCode(oldCode, input.storedHash)) {
      return { ok: false, error: "Der alte Code stimmt nicht." };
    }
  }

  return { ok: true, code: newCode };
}

/** Ergebnis der Server-Action; der Code selbst wird nie zurückgegeben. */
export type CodeChangeState =
  | { ok: true; name: string }
  | { ok: false; error: string }
  | null;
