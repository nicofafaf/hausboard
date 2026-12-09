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
import { bilderPaare, szenenReihenfolge } from "./minigame-21-deutschhof-bildergeschichte";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type BilderState = {
  playAt: number;
  fensterMs: number;
  szenen: { id: string; name: string; lon: number }[];
  karten: Record<string, string[]>;
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-21-deutschhof-bildergeschichte", players, T, () => 0.5, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 21 · Deutschhof: Bildergeschichte", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("sortiert die vier belegten Szenen von West nach Ost", () => {
    const szenen = szenenReihenfolge();
    expect(szenen).toHaveLength(4);
    expect(szenen.map((szene) => szene.id)).toEqual([
      "freiburg-muenster",
      "heidelberg-schloss",
      "salzburg-festung",
      "graz-uhrturm",
    ]);
    for (const szene of szenen) {
      expect(szene.credit.source.length).toBeGreaterThan(0);
      expect(szene.credit.license.length).toBeGreaterThan(0);
      expect(szene.credit.author.length).toBeGreaterThan(0);
      expect(szene.src.startsWith("/images/")).toBe(true);
    }
    expect(bilderPaare(["a", "b", "c", "d"], [])).toBe(0);
  });

  it("legt zwei Karten je Handy auf Plätze und wertet Nachbarschaftspaare", () => {
    const w = start();
    const state = w.run.state as BilderState;
    expect(state.karten[A.id]).toEqual([state.szenen[0].id, state.szenen[2].id]);
    expect(state.karten[B.id]).toEqual([state.szenen[1].id, state.szenen[3].id]);

    let run = w.run;
    const erstes = w.countdownEndsAt + 100;
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: "0" }, erstes);
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "1" }, erstes + 100);
    const zweites = erstes + state.fensterMs;
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: "2" }, zweites);
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "3" }, zweites + 100);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toBe("3 von 3 Nachbarschaftspaaren");
    expect(anna.score).toBe(bert.score);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.solution).toContain("Freiburg im Breisgau");
  });

  it("zeigt je Szene ein belegtes Bild samt Nachweis", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const at = w.countdownEndsAt + 100;
    const tv = familyMinigameTv(w.run, at);
    expect(tv.cells).toHaveLength(4);
    for (const cell of tv.cells) {
      expect(cell.image?.src.startsWith("/images/")).toBe(true);
      expect(cell.image?.alt.length).toBeGreaterThan(0);
    }
    const result = familyMinigameTv(w.run, w.endsAt);
    expect(result.footer).toContain("CC BY");

    const phone = familyMinigamePhone(w.run, A.id, at)!;
    expect(phone.image?.src.startsWith("/images/")).toBe(true);
    expect(phone.options).toHaveLength(4);
    expect(phone.disabled).toBe(false);
    const run = applyFamilyMinigameInput(w.run, A.id, { kind: "choice", value: "0" }, at);
    expect(familyMinigamePhone(run, A.id, at + 50)?.disabled).toBe(true);
  });
});
