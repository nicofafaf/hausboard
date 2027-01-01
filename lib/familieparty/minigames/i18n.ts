/**
 * W12 P1: Übersetzt die Textfelder der Minispiel-Sichten (TV, Handy, Bühnen)
 * über einen gebundenen Übersetzer aus lib/i18n/ui.ts. Inhaltsdaten wie
 * Fragen, Begriffe und Karten bleiben deutsch (keine Übersetzungstreffer).
 */
import type {
  FamilyMinigamePhoneTask,
  FamilyMinigameRacePhone,
  FamilyMinigameRaceTv,
  FamilyMinigameScene,
  FamilyMinigameSluicePhone,
  FamilyMinigameSluiceView,
  FamilyMinigameTvView,
} from "./types";

export type Uebersetzer = (deutsch: string, werte?: Record<string, string | number>) => string;

function raceTv(race: FamilyMinigameRaceTv, s: Uebersetzer): FamilyMinigameRaceTv {
  return {
    ...race,
    cardName: s(race.cardName),
    instruction: s(race.instruction),
    announcement: race.announcement ? s(race.announcement) : null,
    lanes: race.lanes.map((lane) => ({
      ...lane,
      last: lane.last ? s(lane.last) : null,
      remaining: s(lane.remaining),
    })),
  };
}

function racePhone(race: FamilyMinigameRacePhone, s: Uebersetzer): FamilyMinigameRacePhone {
  return {
    ...race,
    cardName: s(race.cardName),
    last: race.last ? s(race.last) : null,
    remaining: s(race.remaining),
  };
}

function sluiceView(sluice: FamilyMinigameSluiceView, s: Uebersetzer): FamilyMinigameSluiceView {
  return {
    ...sluice,
    solution: sluice.solution ? s(sluice.solution) : null,
    chambers: sluice.chambers.map((chamber) => ({ ...chamber, status: s(chamber.status) })),
  };
}

function sluicePhone(sluice: FamilyMinigameSluicePhone, s: Uebersetzer): FamilyMinigameSluicePhone {
  return { ...sluice };
}

function sceneWert(scene: FamilyMinigameScene, s: Uebersetzer): FamilyMinigameScene {
  return {
    ...scene,
    headline: s(scene.headline),
    caption: s(scene.caption),
    roundLabel: scene.roundLabel ? s(scene.roundLabel) : scene.roundLabel,
    image: scene.image ? bild(scene.image, s) : scene.image,
    rows: scene.rows.map((row) => ({
      ...row,
      value: s(row.value),
      status: s(row.status),
    })),
  };
}

function bild<T extends { alt: string }>(image: T, s: Uebersetzer): T {
  return { ...image, alt: s(image.alt) };
}

export function uebersetzeTvView(view: FamilyMinigameTvView | null | undefined, s: Uebersetzer): FamilyMinigameTvView | null {
  if (!view) return null;
  return {
    ...view,
    kicker: s(view.kicker),
    headline: s(view.headline),
    instruction: s(view.instruction),
    detail: view.detail ? s(view.detail) : null,
    footer: view.footer ? s(view.footer) : null,
    solution: view.solution ? s(view.solution) : null,
    image: view.image ? { ...view.image, alt: s(view.image.alt) } : view.image,
    cells: view.cells.map((cell) => ({
      ...cell,
      label: s(cell.label),
      image: cell.image ? bild(cell.image, s) : cell.image,
    })),
    players: view.players.map((row) => ({
      ...row,
      status: s(row.status),
      value: row.value ? s(row.value) : row.value,
    })),
    race: view.race ? raceTv(view.race, s) : view.race,
    sluice: view.sluice ? sluiceView(view.sluice, s) : view.sluice,
    scene: view.scene ? sceneWert(view.scene, s) : view.scene,
  };
}

export function uebersetzePhoneTask(task: FamilyMinigamePhoneTask | null, s: Uebersetzer): FamilyMinigamePhoneTask | null {
  if (!task) return null;
  return {
    ...task,
    title: s(task.title),
    instruction: s(task.instruction),
    detail: task.detail ? s(task.detail) : null,
    confirmLabel: task.confirmLabel ? s(task.confirmLabel) : task.confirmLabel,
    hand: task.hand ? s(task.hand) : task.hand,
    tapLabel: task.tapLabel ? s(task.tapLabel) : task.tapLabel,
    status: s(task.status),
    image: task.image ? bild(task.image, s) : task.image,
    options: task.options?.map((option) => ({
      ...option,
      label: s(option.label),
      image: option.image ? bild(option.image, s) : option.image,
    })),
    cards: task.cards?.map((card) => ({ ...card, label: s(card.label) })),
    race: task.race ? racePhone(task.race, s) : task.race,
    sluice: task.sluice ? sluicePhone(task.sluice, s) : task.sluice,
    unit: task.unit ? s(task.unit) : task.unit,
  };
}
