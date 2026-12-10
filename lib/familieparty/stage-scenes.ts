/**
 * Die Bühne ist eine Ansicht. Szenen sind Zustände, keine Routen.
 * Die Zeiten sind absichtlich hier festgelegt: Test und CSS lesen denselben Wert.
 */
export const STAGE_SCENES = [
  "start",
  "modus",
  "charaktere",
  "raum",
  "einstellungen",
  "einzelspiel",
] as const;

export type StageScene = (typeof STAGE_SCENES)[number];

/** Kamera raus, Kamera rein. Zusammen unter 450 ms. */
export const STAGE_LEAVE_MS = 140;
export const STAGE_ENTER_MS = 190;
export const STAGE_TRANSITION_MS = STAGE_LEAVE_MS + STAGE_ENTER_MS;

export const STAGE_SCENE_LABEL: Record<StageScene, string> = {
  start: "Start",
  modus: "Modus",
  charaktere: "Charaktere",
  raum: "Raum",
  einstellungen: "Einstellungen",
  einzelspiel: "Einzelspiel",
};

export function isStageScene(value: string | null | undefined): value is StageScene {
  return Boolean(value && (STAGE_SCENES as readonly string[]).includes(value));
}

export function stageSceneFromParam(value: string | null | undefined): StageScene {
  return isStageScene(value) ? value : "start";
}
