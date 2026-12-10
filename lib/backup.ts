/**
 * Sicherung des Haushalts als portables JSON. Bewusst ohne Sitzungen,
 * Gast-Codes und Familien-Code-Hashes: Die Sicherung enthält die Haushalts-
 * daten, keine Anmeldegeheimnisse. Codes lassen sich im Zweifel neu setzen.
 */
import type { Scope } from "./types";

export const BACKUP_VERSION = 1;
export const BACKUP_APP = "HausBoard";

export interface BackupPerson {
  id: string;
  name: string;
  role: string;
  rotationOrder: number | null;
  active: boolean;
  /** 18+-Freigabe für Abendspiele; kein Anmeldegeheimnis. */
  adult: boolean;
  createdAt: string;
}

export interface BackupPause {
  id: string;
  personId: string;
  startsOn: string;
  endsOn: string | null;
  note: string | null;
}

export interface BackupArea {
  id: string;
  name: string;
  floor: string;
  floorOrder: number;
  type: string;
  sortOrder: number;
  ownerIds: string[];
}

export interface BackupTask {
  id: string;
  areaId: string;
  scope: Scope;
  title: string;
  details: string | null;
  points: number;
  mandatory: boolean;
  rhythm: string;
  monthsCsv: string | null;
  seasonFrom: string | null;
  seasonTo: string | null;
  cadence: string | null;
  dueOn: string | null;
  archivedAt: string | null;
  sortOrder: number;
  ownerIds: string[];
}

export interface BackupCompletion {
  id: string;
  taskId: string;
  personId: string;
  completedOn: string;
  weekKey: string;
  occurrenceKey: string;
  points: number;
  source: string;
  createdAt: string;
}

export interface BackupOnUseRequest {
  id: string;
  taskId: string;
  requestedByPersonId: string | null;
  createdAt: string;
  closedAt: string | null;
}

export interface BackupData {
  people: BackupPerson[];
  pauses: BackupPause[];
  areas: BackupArea[];
  tasks: BackupTask[];
  completions: BackupCompletion[];
  onUseRequests: BackupOnUseRequest[];
  shoppingItems: BackupShoppingItem[];
  wasteSchedules: BackupWasteSchedule[];
  wasteConfirmations: BackupWasteConfirmation[];
  wasteExceptions: BackupWasteException[];
}

export interface BackupWasteSchedule {
  kind: string;
  rhythm: string;
  startOn: string;
  note: string | null;
}

export interface BackupWasteConfirmation {
  id: string;
  kind: string;
  date: string;
  putOutAt: string | null;
  putOutByPersonId: string | null;
  broughtInAt: string | null;
  broughtInByPersonId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackupWasteException {
  id: string;
  kind: string;
  date: string;
  movedTo: string | null;
  createdAt: string;
}

export interface BackupShoppingItem {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  done: boolean;
  priority: boolean;
  createdByPersonId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface BackupCounts {
  people: number;
  areas: number;
  tasks: number;
  archivedTasks: number;
  completions: number;
  pauses: number;
  onUseRequests: number;
  shoppingItems: number;
  wasteSchedules: number;
  wasteConfirmations: number;
  wasteExceptions: number;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  counts: BackupCounts;
  data: BackupData;
}

export function backupCounts(data: BackupData): BackupCounts {
  return {
    people: data.people.length,
    areas: data.areas.length,
    tasks: data.tasks.length,
    archivedTasks: data.tasks.filter((task) => task.archivedAt !== null).length,
    completions: data.completions.length,
    pauses: data.pauses.length,
    onUseRequests: data.onUseRequests.length,
    shoppingItems: data.shoppingItems.length,
    wasteSchedules: data.wasteSchedules.length,
    wasteConfirmations: data.wasteConfirmations.length,
    wasteExceptions: data.wasteExceptions.length,
  };
}

export function buildBackup(data: BackupData, exportedAt: Date = new Date()): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    counts: backupCounts(data),
    data,
  };
}

/** Grobe Formprüfung – für eine spätere Wiederherstellung und für Tests. */
export function isBackupFile(value: unknown): value is BackupFile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<BackupFile>;
  if (candidate.app !== BACKUP_APP || candidate.version !== BACKUP_VERSION) return false;
  if (typeof candidate.exportedAt !== "string") return false;
  const data = candidate.data as Partial<BackupData> | undefined;
  if (!data || typeof data !== "object") return false;
  return (
    Array.isArray(data.people) &&
    Array.isArray(data.areas) &&
    Array.isArray(data.tasks) &&
    Array.isArray(data.completions)
  );
}
