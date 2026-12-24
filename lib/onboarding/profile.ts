/**
 * Erster Start: eine Seite, drei Schritte – Name, Gesicht, Farbe.
 * Reine Regeln ohne Datenbank, damit der Ablauf ohne Browser prüfbar bleibt.
 */
import {
  DEFAULT_AVATAR,
  fieldById,
  type Avatar,
} from "../avatar";

export const ONBOARDING_STEPS = [
  { id: "name", label: "Name", question: "Wie heißt du?" },
  { id: "gesicht", label: "Gesicht", question: "Welches Gesicht passt zu dir?" },
  { id: "farbe", label: "Farbe", question: "Welche Farbe trägst du?" },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

export function nextOnboardingStep(step: number): number {
  return Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, Math.trunc(step) + 1));
}

export function previousOnboardingStep(step: number): number {
  return Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, Math.trunc(step) - 1));
}

export interface ProfileNameResult {
  ok: boolean;
  name?: string;
  error?: string;
}

export function validateProfileName(raw: string): ProfileNameResult {
  const name = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (name.length === 0) return { ok: false, error: "Der Name fehlt. Gib einen Namen ein." };
  if (name.length < 2) return { ok: false, error: "Der Name braucht mindestens zwei Zeichen." };
  if (name.length > 40) return { ok: false, error: "Der Name ist zu lang. Höchstens 40 Zeichen." };
  return { ok: true, name };
}

/** Gesicht (1 von 3) und Shirtfarbe (Option-ID) in einen gültigen Seed schreiben. */
export function applyProfileAvatar(
  base: Avatar | null | undefined,
  faceIndex: number,
  shirtColorId: string,
): Avatar {
  const next: Avatar = { ...(base ?? DEFAULT_AVATAR) };
  const faceOptions = fieldById("face").options;
  const faceValue = Number.isFinite(faceIndex) ? Math.trunc(faceIndex) : -1;
  next.face = faceValue >= 0 && faceValue < faceOptions.length ? faceValue : 0;
  const shirtOptions = fieldById("shirt").options;
  const shirt = shirtOptions.findIndex((option) => option.id === shirtColorId);
  next.shirt = shirt >= 0 ? shirt : 0;
  // Das gewählte Gesicht bleibt auch in der 2D-Vorschau freundlich.
  next.mouth = 0;
  return next;
}

export const PROFILE_FACE_OPTIONS = fieldById("face").options;
export const PROFILE_COLOR_OPTIONS = fieldById("shirt").options;
