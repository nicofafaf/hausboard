/** Grundtypen des Haushalts. Der Datenzugriff (lib/repo.ts) füllt sie aus der DB. */
import type { RhythmSpec } from "./rhythm";

export type DayKey = string;
export type Scope = "SHARED" | "PRIVATE";
export type AreaType = "SHARED" | "PRIVATE";

export interface PersonRecord {
  id: string;
  name: string;
  role: string; // ADMIN | FAMILY | FRIEND | GUEST | TV
  rotationOrder: number | null;
  active: boolean;
  canConfirm?: boolean;
  earnsPoints?: boolean;
  getsReminders?: boolean;
  expiresAt?: number | null;
  /** Freiwilliges Foto als Daten-URL; nur bei Gästen üblich. */
  photo?: string | null;
  /** Figur als Seed; null heißt: es gilt weiter die Initiale. */
  avatarSeed?: string | null;
  /** Welle W3: Figur als JSON aus Reglerwerten (kein Bild). */
  figurJson?: string | null;
  /** Gewählte echte 3D-Teile; null heißt: die Vorgabe aus dem Seed gilt. */
  bodyStyle?: string | null;
  hairStyle?: string | null;
  beardStyle?: string | null;
  browsStyle?: string | null;
}

export interface PauseRecord {
  id: string;
  personId: string;
  startsOn: DayKey;
  endsOn: DayKey | null;
  /** SICK | VACATION | AWAY */
  kind?: string;
}

export interface AreaRecord {
  id: string;
  name: string;
  floor: string;
  floorOrder: number;
  type: AreaType;
  ownerIds: string[];
  sortOrder: number;
}

export interface TaskRecord {
  id: string;
  areaId: string;
  scope: Scope;
  title: string;
  details: string | null;
  points: number;
  mandatory: boolean;
  rhythm: RhythmSpec;
  /** Effektive Besitzer bei privaten Aufgaben (TaskOwner, sonst Bereichs-Owner). */
  ownerIds: string[];
  /** Nur bei rhythm.type === "once": fester Kalendertag. */
  dueOn?: string | null;
  sortOrder: number;
  /** Feste Zuständigkeit nach Übernahme oder Tausch. */
  assigneeId?: string | null;
}

export interface CompletionRecord {
  id: string;
  taskId: string;
  personId: string;
  completedOn: DayKey;
  weekKey: string;
  occurrenceKey: string;
  points: number;
  source: string; // NORMAL | TAKEOVER | ON_USE | JOKER | GUEST
  /** Name des Gastes, wenn ein Gast mitgeholfen hat. */
  guestName?: string | null;
  /** CONFIRMED | PENDING | REJECTED | AUTO; fehlt = alte Zeile, gilt als bestätigt. */
  status?: string;
  reportedAt?: string | null;
  confirmedAt?: string | null;
  confirmedByPersonId?: string | null;
  rejectReason?: string | null;
  createdAt: string;
}

export interface OnUseRecord {
  id: string;
  taskId: string;
  requestedByPersonId: string | null;
  createdAt: string;
}

/** Alles, was die Ansichten für einen Tag brauchen – ein Lesevorgang. */
export interface Snapshot {
  dayKey: DayKey;
  people: PersonRecord[];
  pauses: PauseRecord[];
  areas: AreaRecord[];
  tasks: TaskRecord[];
  completions: CompletionRecord[];
  onUseRequests: OnUseRecord[];
}
