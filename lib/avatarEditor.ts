/**
 * Die ehrliche Schrittfolge des Figuren-Editors. Ein Schritt darf mehrere
 * Regler enthalten (Größe, Mund, Muster), aber keine Einstellung kommt
 * doppelt vor. Die 3D-Teile folgen der Seed-Auswahl, statt ein zweites Menü
 * für dieselbe Frisur, denselben Bart oder dieselben Brauen zu öffnen.
 */
import type { AvatarFieldId } from "./avatar";
import type { CharacterPartKind } from "./characters/assets";

export type EditorStepId =
  | "koerper"
  | "haut"
  | "haare"
  | "bart"
  | "brauen"
  | "augen"
  | "gesicht"
  | "oberteil"
  | "hose"
  | "schuhe"
  | "accessoires"
  | "name";

export type EditorGroup =
  | { kind: "field"; field: AvatarFieldId; label: string; question: string }
  | { kind: "part"; part: CharacterPartKind; label: string; question: string };

export interface EditorStep {
  id: EditorStepId;
  label: string;
  question: string;
  hint?: string;
  groups: readonly EditorGroup[];
  /** Ein Textfeld statt Kacheln; nur der Name-Schritt. */
  nameField?: boolean;
  /** Ohne GLB zeigt die Hauptfläche bewusst die 2D-Figur. */
  preview: "3d" | "2d";
  /** Das GLB kennt diese Feinheit nicht – ein beschriftetes 2D-Detail zeigt sie. */
  detail?: "portrait";
}

export const EDITOR_STEPS: readonly EditorStep[] = [
  {
    id: "koerper",
    label: "Körper",
    question: "Welcher Körper und welche Größe?",
    hint: "Der Körper ist ein echtes 3D-Modell; die Größe skaliert die Figur.",
    preview: "3d",
    groups: [
      { kind: "part", part: "body", label: "Körper", question: "Welcher Körper?" },
      { kind: "field", field: "height", label: "Größe", question: "Wie groß ist die Figur?" },
    ],
  },
  {
    id: "haut",
    label: "Hautfarbe",
    question: "Welcher Hautton?",
    preview: "3d",
    groups: [{ kind: "field", field: "skin", label: "Hautton", question: "Welcher Hautton?" }],
  },
  {
    id: "haare",
    label: "Haare",
    question: "Welche Frisur und Haarfarbe?",
    hint: "Die Frisur wählt zugleich das passende 3D-Modell – ein Menü, keine Dopplung.",
    preview: "3d",
    detail: "portrait",
    groups: [
      { kind: "field", field: "hair", label: "Frisur", question: "Welche Frisur?" },
      { kind: "field", field: "hairColor", label: "Haarfarbe", question: "Welche Haarfarbe?" },
    ],
  },
  {
    id: "bart",
    label: "Bart",
    question: "Welcher Bart?",
    hint: "Schnauzer und Kinnbart zeigt die 3D-Figur als Vollbart; das 2D-Detail bleibt genau.",
    preview: "3d",
    detail: "portrait",
    groups: [{ kind: "field", field: "beard", label: "Bart", question: "Bart?" }],
  },
  {
    id: "brauen",
    label: "Augenbrauen",
    question: "Welche Augenbrauen?",
    preview: "3d",
    detail: "portrait",
    groups: [{ kind: "field", field: "brows", label: "Brauen", question: "Welche Brauen?" }],
  },
  {
    id: "augen",
    label: "Augen",
    question: "Welche Augen?",
    preview: "3d",
    detail: "portrait",
    groups: [{ kind: "field", field: "eyes", label: "Augen", question: "Welche Augen?" }],
  },
  {
    id: "gesicht",
    label: "Gesicht",
    question: "Welche Gesichtsform und welcher Mund?",
    preview: "3d",
    detail: "portrait",
    groups: [
      { kind: "field", field: "face", label: "Gesichtsform", question: "Welche Gesichtsform passt?" },
      { kind: "field", field: "mouth", label: "Mund", question: "Welcher Mund?" },
    ],
  },
  {
    id: "oberteil",
    label: "Oberteil",
    question: "Welche Shirtfarbe und welches Muster?",
    preview: "3d",
    detail: "portrait",
    groups: [
      { kind: "field", field: "shirt", label: "Shirtfarbe", question: "Welche Shirtfarbe?" },
      { kind: "field", field: "pattern", label: "Muster", question: "Muster auf dem Shirt?" },
    ],
  },
  {
    id: "hose",
    label: "Hose",
    question: "Welche Hosenfarbe?",
    hint: "Für die Hose gibt es kein 3D-Modell – hier zeichnet die 2D-Figur.",
    preview: "2d",
    groups: [{ kind: "field", field: "pants", label: "Hose", question: "Welche Hosenfarbe?" }],
  },
  {
    id: "schuhe",
    label: "Schuhe",
    question: "Welche Schuhe?",
    hint: "Für Schuhe gibt es kein 3D-Modell – hier zeichnet die 2D-Figur.",
    preview: "2d",
    groups: [{ kind: "field", field: "shoes", label: "Schuhe", question: "Welche Schuhe?" }],
  },
  {
    id: "accessoires",
    label: "Accessoires",
    question: "Brille und Kopfbedeckung?",
    preview: "3d",
    detail: "portrait",
    groups: [
      { kind: "field", field: "glasses", label: "Brille", question: "Brille oder nicht?" },
      { kind: "field", field: "hat", label: "Kopfbedeckung", question: "Noch eine Kopfbedeckung?" },
    ],
  },
  {
    id: "name",
    label: "Name",
    question: "Wie heißt die Person?",
    hint: "Der Name erscheint am TV und in der Hausansicht. Die Figur bleibt dieselbe.",
    preview: "3d",
    nameField: true,
    groups: [],
  },
];

/** Die Schnellversion für Gäste: vier Schritte, wie bisher. */
export const GUEST_EDITOR_STEPS: readonly EditorStep[] = [
  {
    id: "gesicht",
    label: "Gesicht",
    question: "Welche Gesichtsform passt?",
    preview: "3d",
    groups: [{ kind: "field", field: "face", label: "Gesichtsform", question: "Welche Gesichtsform passt?" }],
  },
  {
    id: "haare",
    label: "Haare",
    question: "Welche Frisur?",
    preview: "3d",
    groups: [{ kind: "field", field: "hair", label: "Frisur", question: "Welche Frisur?" }],
  },
  {
    id: "oberteil",
    label: "Oberteil",
    question: "Welche Shirtfarbe?",
    preview: "3d",
    groups: [{ kind: "field", field: "shirt", label: "Shirtfarbe", question: "Welche Shirtfarbe?" }],
  },
  {
    id: "accessoires",
    label: "Kopfbedeckung",
    question: "Noch eine Kopfbedeckung?",
    preview: "3d",
    groups: [{ kind: "field", field: "hat", label: "Kopfbedeckung", question: "Noch eine Kopfbedeckung?" }],
  },
];

/** Alle Regler, die in einer Schrittfolge vorkommen – für Tests und Prüfungen. */
export function fieldsInSteps(steps: readonly EditorStep[]): AvatarFieldId[] {
  return steps.flatMap((step) =>
    step.groups.flatMap((group) => (group.kind === "field" ? [group.field] : [])),
  );
}
