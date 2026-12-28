/**
 * Sicherung des Haushalts als portables JSON. Bewusst ohne Sitzungen,
 * Gast-Codes, Familien-Codes, Sicherheitswörter, Passkeys, Push-Schlüssel,
 * Kalender-Token und TV-Kopplungen: Die Sicherung enthält die Haushalts-
 * daten, keine Anmeldegeheimnisse. Codes lassen sich im Zweifel neu setzen.
 */
import type { Prisma } from "@prisma/client";
import type { Scope } from "./types";

export const BACKUP_VERSION = 2;
export const BACKUP_APP = "HausBoard";

export interface BackupPerson {
  id: string;
  name: string;
  role: string;
  rotationOrder: number | null;
  active: boolean;
  canConfirm: boolean;
  earnsPoints: boolean;
  getsReminders: boolean;
  expiresAt: string | null;
  /** Freiwilliges Foto als Daten-URL; kein Geheimnis. */
  photo: string | null;
  /** 18+-Freigabe für Abendspiele; kein Anmeldegeheimnis. */
  adult: boolean;
  soundOn: boolean | null;
  allergies: string[];
  dislikes: string[];
  avatarSeed: string | null;
  profileDoneAt: string | null;
  bodyStyle: string | null;
  hairStyle: string | null;
  beardStyle: string | null;
  browsStyle: string | null;
  createdAt: string;
}

export interface BackupPause {
  id: string;
  personId: string;
  startsOn: string;
  endsOn: string | null;
  kind: string;
  note: string | null;
  createdAt: string;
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
  assigneeId: string | null;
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
  guestName: string | null;
  status: string;
  reportedAt: string | null;
  confirmedAt: string | null;
  confirmedByPersonId: string | null;
  rejectReason: string | null;
  createdAt: string;
}

export interface BackupOnUseRequest {
  id: string;
  taskId: string;
  requestedByPersonId: string | null;
  createdAt: string;
  closedAt: string | null;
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
  deletedAt: string | null;
}

export interface BackupSpecialDay {
  id: string;
  personId: string | null;
  kind: string;
  title: string | null;
  day: number;
  month: number;
  year: number | null;
  gift: string | null;
  createdByPersonId: string | null;
  createdAt: string;
}

export interface BackupTaskTemplate {
  id: string;
  personId: string;
  title: string;
  areaId: string;
  points: number;
  rhythm: string;
  createdAt: string;
}

export interface BackupHouseNotice {
  id: string;
  personId: string | null;
  personName: string;
  text: string;
  kind: string;
  createdAt: string;
}

export interface BackupWasteAppointment {
  id: string;
  kind: string;
  date: string;
  createdAt: string;
}

export interface BackupWasteCycle {
  kind: string;
  rhythm: string;
  startOn: string;
  updatedAt: string;
}

export interface BackupWasteConfirmation {
  id: string;
  kind: string;
  date: string;
  putOutAt: string | null;
  putOutByPersonId: string | null;
  broughtInAt: string | null;
  broughtInByPersonId: string | null;
  claimedByPersonId: string | null;
  claimedAt: string | null;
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

export interface BackupWeekPack {
  id: string;
  weekKey: string;
  startsOn: string;
  theme: string;
  accent: string;
  boxId: string;
  active: boolean;
  pricePaid: number;
  revealedCount: number;
  timeBudget: number | null;
  leftovers: string[];
  freeSwapUsed: boolean;
  paidSwapUsed: boolean;
  drawnByPersonId: string | null;
  openedAt: string | null;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackupWeekPackCard {
  id: string;
  packId: string;
  recipeId: string;
  drawIndex: number;
  dayIndex: number;
  stage: string | null;
  sortOrder: number;
  fitNote: string | null;
  isNewStage: boolean;
}

export interface BackupWeekPackSwap {
  id: string;
  packId: string;
  cardId: string;
  oldRecipeId: string;
  newRecipeId: string;
  cost: number;
  createdAt: string;
}

export interface BackupMealCard {
  id: string;
  weekKey: string;
  title: string;
  createdByPersonId: string | null;
  createdAt: string;
}

export interface BackupMealIngredient {
  id: string;
  mealCardId: string;
  name: string;
  sortOrder: number;
  shoppingItemId: string | null;
}

export interface BackupMealExpense {
  id: string;
  amountCents: number;
  spentOn: string;
  purpose: string;
  weekKey: string;
  createdByPersonId: string | null;
  createdAt: string;
}

export interface BackupTalerAccount {
  id: string;
  balance: number;
  updatedAt: string;
}

export interface BackupTalerEntry {
  id: string;
  accountId: string;
  amount: number;
  reason: string;
  source: string;
  ref: string | null;
  createdAt: string;
}

export interface BackupTalerGrant {
  id: string;
  partyId: string;
  personId: string;
  personName: string;
  weekKey: string;
  earned: number;
  amount: number;
  createdAt: string;
}

export interface BackupSoloRecord {
  id: string;
  gameId: string;
  playerId: string;
  playerName: string;
  value: number;
  unit: string;
  better: string;
  at: string;
  updatedAt: string;
}

export interface BackupPartyHistory {
  id: string;
  partyId: string;
  playedAt: string;
  rounds: number;
  winnerId: string | null;
  winnerName: string;
  winnerCoins: number;
  rows: Prisma.JsonValue;
  createdAt: string;
}

export interface BackupKistenDraw {
  id: string;
  chestId: string;
  recipeId: string;
  mythicRecipeId: string | null;
  stage: string;
  pricePaid: number;
  variant: string | null;
  weekKey: string;
  drawnByPersonId: string | null;
  drawnAt: string;
}

export interface BackupMythicKey {
  id: string;
  reason: string;
  weekKey: string;
  note: string | null;
  grantedAt: string;
  usedAt: string | null;
  usedOnDrawId: string | null;
}

export interface BackupChronikEntry {
  id: string;
  drawId: string;
  chestId: string;
  recipeId: string;
  recipeName: string;
  personId: string | null;
  personName: string;
  drawnAt: string;
}

export interface BackupCookDuel {
  id: string;
  weekKey: string;
  boxId: string;
  playerAId: string;
  playerBId: string;
  playerAName: string;
  playerBName: string;
  recipeAId: string;
  recipeBId: string;
  stageA: string;
  stageB: string;
  timeA: number | null;
  timeB: number | null;
  status: string;
  outcome: string | null;
  winnerId: string | null;
  createdAt: string;
  drawnAAt: string | null;
  drawnBAt: string | null;
  finishedAt: string | null;
}

export interface BackupCookedWeek {
  weekKey: string;
  cookedAt: string;
  count: number;
}

export interface BackupRecipeCollection {
  recipeId: string;
  stage: string;
  firstDrawnAt: string;
  lastDrawnAt: string;
  drawCount: number;
  cookedCount: number;
}

export interface BackupWeekDrawAssignment {
  id: string;
  taskId: string;
  personId: string;
  title: string;
  points: number;
  scope: string;
  sortOrder: number;
}

export interface BackupWeekDraw {
  id: string;
  weekKey: string;
  run: number;
  seed: string;
  createdBy: string | null;
  createdAt: string;
  assignments: BackupWeekDrawAssignment[];
}

export interface BackupJoker {
  id: string;
  personId: string;
  earnedOnTaskId: string;
  earnedOn: string;
  usedOnTaskId: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface BackupTaskHandover {
  id: string;
  taskId: string;
  fromPersonId: string;
  toPersonId: string;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface BackupData {
  people: BackupPerson[];
  pauses: BackupPause[];
  areas: BackupArea[];
  tasks: BackupTask[];
  completions: BackupCompletion[];
  onUseRequests: BackupOnUseRequest[];
  shoppingItems: BackupShoppingItem[];
  specialDays: BackupSpecialDay[];
  taskTemplates: BackupTaskTemplate[];
  houseNotices: BackupHouseNotice[];
  wasteAppointments: BackupWasteAppointment[];
  wasteCycles: BackupWasteCycle[];
  wasteConfirmations: BackupWasteConfirmation[];
  wasteExceptions: BackupWasteException[];
  weekPacks: BackupWeekPack[];
  weekPackCards: BackupWeekPackCard[];
  weekPackSwaps: BackupWeekPackSwap[];
  mealCards: BackupMealCard[];
  mealIngredients: BackupMealIngredient[];
  mealExpenses: BackupMealExpense[];
  talerAccounts: BackupTalerAccount[];
  talerEntries: BackupTalerEntry[];
  talerGrants: BackupTalerGrant[];
  soloRecords: BackupSoloRecord[];
  familiePartyHistory: BackupPartyHistory[];
  kistenDraws: BackupKistenDraw[];
  mythicKeys: BackupMythicKey[];
  chronikEntries: BackupChronikEntry[];
  cookDuels: BackupCookDuel[];
  cookedWeeks: BackupCookedWeek[];
  recipeCollections: BackupRecipeCollection[];
  weekDraws: BackupWeekDraw[];
  jokers: BackupJoker[];
  taskHandovers: BackupTaskHandover[];
}

/** Pflichtfelder: fehlen sie, ist die Datei keine Sicherung. */
const CORE_SECTIONS = [
  "people",
  "areas",
  "tasks",
  "completions",
  "wasteAppointments",
  "wasteCycles",
] as const;

export interface BackupCounts {
  people: number;
  pauses: number;
  areas: number;
  tasks: number;
  archivedTasks: number;
  completions: number;
  onUseRequests: number;
  shoppingItems: number;
  specialDays: number;
  taskTemplates: number;
  houseNotices: number;
  wasteAppointments: number;
  wasteCycles: number;
  wasteConfirmations: number;
  wasteExceptions: number;
  weekPacks: number;
  weekPackCards: number;
  weekPackSwaps: number;
  mealCards: number;
  mealIngredients: number;
  mealExpenses: number;
  talerAccounts: number;
  talerEntries: number;
  talerGrants: number;
  soloRecords: number;
  familiePartyHistory: number;
  kistenDraws: number;
  mythicKeys: number;
  chronikEntries: number;
  cookDuels: number;
  cookedWeeks: number;
  recipeCollections: number;
  weekDraws: number;
  jokers: number;
  taskHandovers: number;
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
    pauses: data.pauses.length,
    areas: data.areas.length,
    tasks: data.tasks.length,
    archivedTasks: data.tasks.filter((task) => task.archivedAt !== null).length,
    completions: data.completions.length,
    onUseRequests: data.onUseRequests.length,
    shoppingItems: data.shoppingItems.length,
    specialDays: data.specialDays.length,
    taskTemplates: data.taskTemplates.length,
    houseNotices: data.houseNotices.length,
    wasteAppointments: data.wasteAppointments.length,
    wasteCycles: data.wasteCycles.length,
    wasteConfirmations: data.wasteConfirmations.length,
    wasteExceptions: data.wasteExceptions.length,
    weekPacks: data.weekPacks.length,
    weekPackCards: data.weekPackCards.length,
    weekPackSwaps: data.weekPackSwaps.length,
    mealCards: data.mealCards.length,
    mealIngredients: data.mealIngredients.length,
    mealExpenses: data.mealExpenses.length,
    talerAccounts: data.talerAccounts.length,
    talerEntries: data.talerEntries.length,
    talerGrants: data.talerGrants.length,
    soloRecords: data.soloRecords.length,
    familiePartyHistory: data.familiePartyHistory.length,
    kistenDraws: data.kistenDraws.length,
    mythicKeys: data.mythicKeys.length,
    chronikEntries: data.chronikEntries.length,
    cookDuels: data.cookDuels.length,
    cookedWeeks: data.cookedWeeks.length,
    recipeCollections: data.recipeCollections.length,
    weekDraws: data.weekDraws.length,
    jokers: data.jokers.length,
    taskHandovers: data.taskHandovers.length,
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

/** Formprüfung: passende App, Version und alle Pflichtlisten vorhanden. */
export function isBackupFile(value: unknown): value is BackupFile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<BackupFile>;
  if (candidate.app !== BACKUP_APP || candidate.version !== BACKUP_VERSION) return false;
  if (typeof candidate.exportedAt !== "string") return false;
  const data = candidate.data as Partial<BackupData> | undefined;
  if (!data || typeof data !== "object") return false;
  if (!CORE_SECTIONS.every((key) => Array.isArray(data[key]))) return false;
  return Array.isArray(data.people) && data.people.length > 0;
}

/** Alle übrigen Listen als leere Liste, falls eine Datei eine Sektion nicht hat. */
export function normalizeBackupData(input: BackupData): BackupData {
  const keys = Object.keys(emptyBackupData()) as (keyof BackupData)[];
  const result = emptyBackupData();
  for (const key of keys) {
    const value = input[key];
    if (Array.isArray(value)) {
      (result as unknown as Record<string, unknown[]>)[key] = value;
    }
  }
  return result;
}

export function emptyBackupData(): BackupData {
  return {
    people: [],
    pauses: [],
    areas: [],
    tasks: [],
    completions: [],
    onUseRequests: [],
    shoppingItems: [],
    specialDays: [],
    taskTemplates: [],
    houseNotices: [],
    wasteAppointments: [],
    wasteCycles: [],
    wasteConfirmations: [],
    wasteExceptions: [],
    weekPacks: [],
    weekPackCards: [],
    weekPackSwaps: [],
    mealCards: [],
    mealIngredients: [],
    mealExpenses: [],
    talerAccounts: [],
    talerEntries: [],
    talerGrants: [],
    soloRecords: [],
    familiePartyHistory: [],
    kistenDraws: [],
    mythicKeys: [],
    chronikEntries: [],
    cookDuels: [],
    cookedWeeks: [],
    recipeCollections: [],
    weekDraws: [],
    jokers: [],
    taskHandovers: [],
  };
}
