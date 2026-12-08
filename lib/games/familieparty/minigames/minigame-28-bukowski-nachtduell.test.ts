import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  NACHT_FORMEN,
  NACHT_LEUCHTEN_MS,
  NACHT_SCHRITT_MS,
  nachtFortschritt,
} from "./minigame-28-bukowski-nachtduell";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-28-bukowski-nachtduell", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

type NachtState = {
  playAt: number;
  ebenen: { folge: number[]; zeigeAb: number; zeigeBis: number; schliesstAt: number }[];
};

/** Tippt eine Folge vollständig nach, Schritt für Schritt im Eingabefenster. */
function nachtippen(run: ReturnType<typeof start>["run"], playerId: string, ebene: NachtState["ebenen"][number]) {
  return ebene.folge.reduce(
    (current, form, index) =>
      applyFamilyMinigameInput(
        current,
        playerId,
        { kind: "choice", value: String(form) },
        ebene.zeigeBis + 50 + index * 100,
      ),
    run,
  );
}

describe("Karte 28 – Bukowski: Nachtduell", () => {
  it("zeigt vier Formen und hält den Takt unter 3 Hz", () => {
    const w = start();
    const state = w.run.state as NachtState;
    expect(NACHT_FORMEN).toHaveLength(4);
    // 700 ms je Schritt sind 1,4 Hz – mit 350 ms Leuchten bleibt es sicher.
    expect(1000 / NACHT_SCHRITT_MS).toBeLessThan(3);
    expect(NACHT_LEUCHTEN_MS).toBeLessThan(NACHT_SCHRITT_MS);
    expect(state.ebenen.length).toBeGreaterThan(0);
    for (const ebene of state.ebenen) {
      expect(ebene.zeigeBis - ebene.zeigeAb).toBe(ebene.folge.length * NACHT_SCHRITT_MS);
      expect(ebene.schliesstAt).toBeGreaterThan(ebene.zeigeBis);
    }
    // Die Folgen wachsen Runde für Runde.
    expect(state.ebenen.map((ebene) => ebene.folge.length)).toEqual(
      [...state.ebenen.map((ebene) => ebene.folge.length)].sort((a, b) => a - b),
    );
  });

  it("wertet die längste fehlerfreie Folge und bricht nur die eigene ab", () => {
    const w = start();
    const state = w.run.state as NachtState;
    let run = nachtippen(w.run, A.id, state.ebenen[0]);
    expect(nachtFortschritt(run.state as never, A.id)).toBe(state.ebenen[0].folge.length);

    // Bert tippt absichtlich falsch: nur seine Folge endet.
    const falsch = (state.ebenen[0].folge[0] + 1) % NACHT_FORMEN.length;
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: String(falsch) }, state.ebenen[0].zeigeBis + 60);
    expect(nachtFortschritt(run.state as never, B.id)).toBe(0);
    const phoneB = familyMinigamePhone(run, B.id, state.ebenen[0].zeigeBis + 100)!;
    expect(phoneB.disabled).toBe(true);
    expect(phoneB.status).toContain("Fehler");
    // Anna ist weiter im Spiel und darf in ihrer nächsten Runde wieder tippen.
    const naechste = state.ebenen[1];
    const phoneA = familyMinigamePhone(run, A.id, naechste.zeigeBis + 50)!;
    expect(phoneA.disabled).toBe(false);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toContain(A.id);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
  });

  it("entscheidet bei gleicher Länge über die schnellere Zeit", () => {
    const w = start();
    const state = w.run.state as NachtState;
    const ebene = state.ebenen[0];
    // Anna tippt sofort, Bert erst später – beide schaffen die erste Folge.
    let schnell = nachtippen(w.run, A.id, ebene);
    const langsam = ebene.folge.reduce(
      (current, form, index) =>
        applyFamilyMinigameInput(
          current,
          B.id,
          { kind: "choice", value: String(form) },
          ebene.zeigeBis + 400 + index * 100,
        ),
      schnell,
    );
    const evaluation = evaluateFamilyMinigame(langsam, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.solution).toContain("Schritte");
  });

  it("sperrt Eingaben während des Vormachens", () => {
    const w = start();
    const state = w.run.state as NachtState;
    const ebene = state.ebenen[0];
    const run = applyFamilyMinigameInput(
      w.run,
      A.id,
      { kind: "choice", value: String(ebene.folge[0]) },
      ebene.zeigeAb + 50,
    );
    expect(nachtFortschritt(run.state as never, A.id)).toBe(0);
    const phone = familyMinigamePhone(w.run, A.id, ebene.zeigeAb + 50)!;
    expect(phone.disabled).toBe(true);
    expect(phone.status).toContain("Merk dir");
  });

  it("zeigt die Folge am TV und erklärt den ruhigen Takt", () => {
    const w = start();
    const state = w.run.state as NachtState;
    const ebene = state.ebenen[0];
    const tv = familyMinigameTv(w.run, ebene.zeigeAb + 10);
    expect(tv.cells).toHaveLength(4);
    expect(tv.cells.some((cell) => cell.tone === "active")).toBe(true);
    expect(tv.detail).toContain("1,4 Hz");
    expect(tv.kicker).toBe("FamilieParty · Duell");
  });
});
