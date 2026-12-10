import { describe, expect, it } from "vitest";
import {
  DUEL_COUNTDOWN_MS,
  DUEL_FORFEIT_MS,
  DUEL_ROUNDS,
  advanceLiveDuel,
  createLiveDuel,
  currentDuelGame,
  duelDeadline,
  markDuelReady,
  playDuelInput,
  type LiveDuel,
  type LiveDuelGameId,
} from "./duell-live";

const T = 1_800_000_000_000;
const c = "p:ada";
const t = "p:bo";

function neu(random: () => number = () => 0.3): LiveDuel {
  return createLiveDuel(c, t, 2, 6, T, random);
}

/** Beide bereit, Countdown vorbei, das Spiel läuft. */
function starte(duel: LiveDuel): LiveDuel {
  let next = duel;
  next = {
    ...next,
    ready: { [c]: true, [t]: true },
    phase: "countdown",
    countdownEndsAt: T + DUEL_COUNTDOWN_MS,
  };
  const advanced = advanceLiveDuel(next, next.countdownEndsAt);
  return advanced.duel;
}

function eingabe(duel: LiveDuel, playerId: string, kind: "tap" | "choice" | "hold" | "release", now: number, value?: string): LiveDuel {
  return playDuelInput(duel, playerId, { kind, value }, now);
}

function folgeEingeben(duel: LiveDuel, playerId: string, start: number): LiveDuel {
  const sequence = duel.current!.sequence;
  let next = duel;
  sequence.forEach((value, index) => {
    next = eingabe(next, playerId, "choice", start + (index + 1) * 100, value);
  });
  return next;
}

/**
 * Spielt eine Runde mit einem klaren Sieger oder Gleichstand. Die Punkte
 * kommen aus echten Eingaben, nicht aus gesetzten Feldern.
 */
function runde(duel: LiveDuel, winner: "challenger" | "target" | "draw"): LiveDuel {
  let next = duel;
  while (next.phase === "countdown") {
    next = advanceLiveDuel(next, next.countdownEndsAt).duel;
  }
  expect(next.phase).toBe("spiel");
  const round = next.current!;
  const start = round.startsAt;
  if (round.gameId === "reaktion") {
    const signal = round.signalAt!;
    const schnell = signal + 100;
    const langsam = signal + 600;
    const cAt = winner === "target" ? langsam : schnell;
    const tAt = winner === "challenger" ? langsam : schnell;
    next = eingabe(next, c, "tap", cAt);
    next = eingabe(next, t, "tap", tAt);
  } else if (round.gameId === "folge") {
    if (winner === "challenger") {
      next = folgeEingeben(next, c, start);
    } else if (winner === "target") {
      next = folgeEingeben(next, t, start);
    } else {
      // Gleichstand: beide tippen exakt gleich schnell.
      next = folgeEingeben(next, c, start);
      next = folgeEingeben(next, t, start);
    }
  } else {
    next = eingabe(next, c, "hold", start);
    next = eingabe(next, t, "hold", start);
    const cAt = start + (winner === "target" ? 2_500 : 2_000);
    const tAt = start + (winner === "challenger" ? 2_500 : winner === "target" ? 1_900 : 2_000);
    if (tAt < cAt) {
      next = eingabe(next, t, "release", tAt);
      next = eingabe(next, c, "release", cAt);
    } else {
      next = eingabe(next, c, "release", cAt);
      next = eingabe(next, t, "release", tAt);
    }
  }
  if (next.phase === "spiel") {
    next = advanceLiveDuel(next, next.current!.endsAt).duel;
  }
  expect(next.phase).toBe("ergebnis");
  return next;
}

function weiter(duel: LiveDuel): LiveDuel {
  let next = advanceLiveDuel(duel, duel.resultEndsAt!).duel;
  if (next.phase === "countdown") {
    next = advanceLiveDuel(next, next.countdownEndsAt).duel;
  }
  return next;
}

describe("Live-Duell – Best of 3", () => {
  it("gewinnt 2:0 und plant drei verschiedene Spiele", () => {
    let duel = starte(neu());
    expect(new Set(duel.games).size).toBe(3);
    const ersteSpiele = new Set<LiveDuelGameId>();

    duel = runde(duel, "challenger");
    ersteSpiele.add(duel.current!.gameId);
    duel = weiter(duel);
    duel = runde(duel, "challenger");
    ersteSpiele.add(duel.current!.gameId);
    duel = weiter(duel);

    expect(duel.phase).toBe("entschieden");
    expect(duel.winnerId).toBe(c);
    expect(duel.outcome).toBe("sieger");
    expect(ersteSpiele.size).toBe(2);
    expect(duel.games).toHaveLength(DUEL_ROUNDS);
    expect(new Set(duel.games).size).toBe(3);
  });

  it("gewinnt 2:1 nach drei Runden", () => {
    let duel = starte(neu());
    duel = runde(duel, "target");
    duel = weiter(duel);
    duel = runde(duel, "challenger");
    duel = weiter(duel);
    duel = runde(duel, "challenger");
    duel = weiter(duel);

    expect(duel.phase).toBe("entschieden");
    expect(duel.winnerId).toBe(c);
    expect(duel.wins[c]).toBe(2);
    expect(duel.wins[t]).toBe(1);
  });

  it("spielt nach 1:1 und Gleichstand eine vierte Runde mit dem ersten Spiel", () => {
    let duel = starte(neu());
    const erstes = duel.games[0];
    duel = runde(duel, "challenger");
    duel = weiter(duel);
    duel = runde(duel, "target");
    duel = weiter(duel);
    duel = runde(duel, "draw");
    duel = weiter(duel);

    expect(duel.phase).toBe("spiel");
    expect(duel.round).toBe(4);
    expect(duel.current!.gameId).toBe(erstes);
    expect(duel.current!.gameId).toBe(currentDuelGame({ ...duel, round: 4 }));
    // Neuer Start: eigene Fristen und eine neue Folge/neues Signal.
    expect(duel.current!.startsAt).toBeGreaterThan(T);
    if (duel.current!.gameId === "reaktion") {
      expect(duel.current!.signalAt).not.toBeNull();
    }
  });

  it("lässt nach 20 Sekunden ohne Lebenszeichen die andere Person gewinnen", () => {
    const duel = neu();
    const entschieden = advanceLiveDuel(duel, T + DUEL_FORFEIT_MS + 1).duel;
    expect(entschieden.phase).toBe("entschieden");
    expect(entschieden.outcome).toBe("aufgabe");
    expect(entschieden.winnerId).toBe(t);
    expect(entschieden.loserId).toBe(c);

    const zu = advanceLiveDuel(entschieden, entschieden.endEndsAt!).duel;
    const fertig = advanceLiveDuel(zu, zu.endEndsAt! + 1);
    expect(fertig.finished).toBe(true);
  });

  it("weist Zuschauer bei jeder Eingabe ab", () => {
    let duel = starte(neu());
    while (duel.phase === "countdown") duel = advanceLiveDuel(duel, duel.countdownEndsAt).duel;
    const zuschauer = "p:zuschauer";
    expect(() => playDuelInput(duel, zuschauer, { kind: "tap" }, duel.current!.startsAt + 100)).toThrow(
      /nicht Teil/,
    );
    expect(() => markDuelReady(duel, zuschauer, T)).toThrow(/nicht Teil/);
    expect(duel.current!.progress[zuschauer]).toBeUndefined();
  });

  it("startet nach 15 Sekunden ohne Bereit trotzdem", () => {
    const duel = neu();
    const start = advanceLiveDuel(duel, duel.readyEndsAt).duel;
    expect(start.phase).toBe("countdown");
    expect(start.ready[c]).toBe(true);
    expect(start.ready[t]).toBe(true);
  });

  it("gibt eine Frist für jede Phase", () => {
    expect(duelDeadline(neu())).toBe(T + 15_000);
  });
});
