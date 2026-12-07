import { describe, expect, it } from "vitest";
import { dealHand } from "./poker";
import { getPoker, joinPoker, mutatePoker, openPoker } from "./pokerRuntime";

describe("Poker-Tische im Speicher", () => {
  it("behält den Stapel beim Wiedereinstieg", () => {
    const t0 = Date.now();
    const table = openPoker({ id: "p:nico", name: "Nico" }, "runtime-seed", t0);
    joinPoker(table.code, { id: "p:selina", name: "Selina" }, t0 + 1);
    mutatePoker(
      table.code,
      (state) => ({
        ...state,
        players: state.players.map((player) =>
          player.id === "p:selina" ? { ...player, stack: 275 } : player,
        ),
      }),
      t0 + 2,
    );

    const after = joinPoker(table.code, { id: "p:selina", name: "Selina" }, t0 + 3);
    expect(after?.players.find((player) => player.id === "p:selina")?.stack).toBe(275);
    expect(after?.players).toHaveLength(2);
  });

  it("gibt erst, wenn alle sitzen, und behält Stapel über die Hand", () => {
    const t0 = Date.now();
    const table = openPoker({ id: "p:nico", name: "Nico" }, "runtime-seed-2", t0);
    joinPoker(table.code, { id: "p:selina", name: "Selina" }, t0 + 1);
    const dealt = mutatePoker(table.code, (state) => dealHand(state, t0 + 2), t0 + 2);
    expect(dealt?.phase).toBe("tauschen");
    expect(dealt?.players.map((player) => player.stack)).toEqual([480, 490]);
    expect(getPoker(table.code, t0 + 3)?.round).toBe(1);
  });
});
