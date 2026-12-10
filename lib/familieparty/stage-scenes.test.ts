import { describe, expect, it } from "vitest";
import {
  STAGE_ENTER_MS,
  STAGE_LEAVE_MS,
  STAGE_SCENES,
  STAGE_SCENE_LABEL,
  STAGE_TRANSITION_MS,
  isStageScene,
  stageSceneFromParam,
} from "./stage-scenes";

describe("FamilieParty – Spiel-Shell", () => {
  it("kennt die sechs Szenen und nennt jede deutsch", () => {
    expect(STAGE_SCENES).toEqual([
      "start",
      "modus",
      "charaktere",
      "raum",
      "einstellungen",
      "einzelspiel",
    ]);
    expect(Object.keys(STAGE_SCENE_LABEL)).toHaveLength(STAGE_SCENES.length);
    for (const scene of STAGE_SCENES) expect(STAGE_SCENE_LABEL[scene].length).toBeGreaterThan(2);
  });

  it("wechselt in 300 bis 450 ms, ohne Ladezustand", () => {
    expect(STAGE_TRANSITION_MS).toBe(STAGE_LEAVE_MS + STAGE_ENTER_MS);
    expect(STAGE_TRANSITION_MS).toBeGreaterThanOrEqual(300);
    expect(STAGE_TRANSITION_MS).toBeLessThan(450);
  });

  it("liest nur bekannte Szenen aus der URL", () => {
    expect(stageSceneFromParam("modus")).toBe("modus");
    expect(stageSceneFromParam("raum")).toBe("raum");
    expect(stageSceneFromParam("unbekannt")).toBe("start");
    expect(stageSceneFromParam(null)).toBe("start");
    expect(isStageScene("charaktere")).toBe(true);
    expect(isStageScene("einkauf")).toBe(false);
  });
});
