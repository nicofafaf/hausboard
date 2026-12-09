import { describe, expect, it, beforeEach } from "vitest";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { resetFamilyPartyRecords } from "../records";
import type { FamilyMinigamePlayer } from "./types";
import {
  GLOCKEN_TAKT_MS,
  glockenBesitzer,
  glockenSerie,
} from "./minigame-18-kilianskirche-glockenfolge";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type GlockenData = {
  members: string[];
  schlaege: { at: number; bell: number }[];
  taps: { playerId: string; bell: number; at: number }[];
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-18-kilianskirche-glockenfolge", players, T, () => 0.25, 1, {
    mode: "team",
    teams,
  });
}

function teamData(state: unknown, team: string): GlockenData {
  return (state as { teamsData: Record<string, GlockenData> }).teamsData[team];
}

describe("Karte 18 · Kilianskirche: Glockenfolge", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("teilt die Glocken auf zwei Handys und wertet die gemeinsame Folge", () => {
    expect(GLOCKEN_TAKT_MS).toBeGreaterThanOrEqual(600);
    const w = start();
    const data = teamData(w.run.state, "t1");
    expect(data.members).toEqual([A.id, B.id]);
    // Zwei Glocken gehören Anna, zwei Bert.
    expect([0, 1, 2, 3].filter((bell) => glockenBesitzer(data.members, bell) === A.id)).toEqual([0, 2]);

    let run = w.run;
    const schlaege = data.schlaege.slice(0, 8);
    for (const schlag of schlaege) {
      const besitzer = glockenBesitzer(data.members, schlag.bell);
      run = applyFamilyMinigameInput(run, besitzer, { kind: "choice", value: String(schlag.bell) }, schlag.at);
    }
    const serie = glockenSerie(teamData(run.state, "t1"));
    expect(serie.best).toBe(8);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.score).toBe(bert.score);
    expect(anna.label).toContain("8 in Folge");
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
  });

  it("bleibt ohne Ton wertbar: Note und Aufblinken am TV, eigene Glocken am Handy", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const data = teamData(w.run.state, "t1");
    const at = data.schlaege[0].at;

    const tv = familyMinigameTv(w.run, at);
    // Jede Glocke trägt eine sichtbare Note, die laufende Glocke blinkt auf.
    expect(tv.cells).toHaveLength(4);
    for (const cell of tv.cells) expect(cell.label).toMatch(/[♪♫♩♬]/);
    expect(tv.cells.filter((cell) => cell.tone === "active")).toHaveLength(1);
    expect(tv.cells[data.schlaege[0].bell].tone).toBe("active");
    // Es gibt kein Tonfeld, an dem die Wertung hängen könnte.
    expect(Object.keys(tv)).not.toContain("sound");

    const anna = familyMinigamePhone(w.run, A.id, at)!;
    expect(anna.mode).toBe("choice");
    expect(anna.options?.map((option) => option.id)).toEqual(["0", "2"]);
    expect(anna.disabled).toBe(false);
    const bert = familyMinigamePhone(w.run, B.id, at)!;
    expect(bert.options?.map((option) => option.id)).toEqual(["1", "3"]);

    // Nur mit diesen Tipps, ohne jeden Ton, entsteht ein Wert.
    const run = applyFamilyMinigameInput(
      w.run,
      glockenBesitzer(data.members, data.schlaege[0].bell),
      { kind: "choice", value: String(data.schlaege[0].bell) },
      at,
    );
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.coreValues?.[A.id].value).toBe(1);
    expect(evaluation.coreValues?.[A.id].recordEligible).toBe(true);
  });
});
