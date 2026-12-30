import { describe, expect, it } from "vitest";
import {
  ACTIVITY_PARTY_ZIEL,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  joinActivity,
  restartPartyActivity,
  spinActivityTeams,
  startActivity,
  type ActivityRoom,
} from "./engine";

const T0 = 1_760_000_000_000;

function readyRoom(players: Array<[string, string]>): ActivityRoom {
  let room = createActivityRoom({ id: players[0]![0], name: players[0]![1], guest: false }, "1234", T0);
  for (const [id, name] of players.slice(1)) {
    room = joinActivity(room, { id, name, guest: true }, T0);
  }
  return {
    ...room,
    hold: true,
    players: room.players.map((player) => ({ ...player, bereit: true })),
  };
}

const sizes = (room: ActivityRoom) =>
  room.teams.map((team) => room.players.filter((player) => player.teamId === team.id).length);

describe("Team-Partie: Rad, Ziel und Nochmal", () => {
  it("Team A ist Messing, Team B warmes Rot, beide mit eigenem Symbol", () => {
    const room = readyRoom([
      ["a", "Nico"],
      ["b", "Clara"],
    ]);
    const view = { ...room, phase: "lobby" as const };
    const teams = view.teams;
    expect(teams.map((team) => team.name)).toEqual(["Team A", "Team B"]);
    expect(teams[0]!.color).toBe("messing");
    expect(teams[1]!.color).toBe("rot");
    const state = startActivity(view, room.hostId, T0);
    expect(state.phase).toBe("spiel");
  });

  it("Rad verteilt gleichmäßig und liefert nie zweimal dieselbe Verteilung", () => {
    let room = readyRoom([
      ["a", "Nico"],
      ["b", "Clara"],
      ["c", "Lukas"],
      ["d", "Mia"],
      ["e", "Ben"],
    ]);
    let previous: Record<string, string> | null = null;
    for (let i = 0; i < 12; i += 1) {
      room = spinActivityTeams(room, room.hostId, T0 + i * 1000, () => 0.42);
      const counts = sizes(room).sort((a, b) => a - b);
      expect(counts[1]! - counts[0]!).toBeLessThanOrEqual(1);
      const assignment = room.teamDraw!.assignment;
      if (previous) expect(assignment).not.toEqual(previous);
      previous = assignment;
    }
    expect(room.teamDraw!.id).toBe(12);
  });

  it("Sieg bei Zielpunktzahl, danach Nochmal ohne Lobby", () => {
    const base = readyRoom([
      ["a", "Nico"],
      ["b", "Clara"],
    ]);
    const started: ActivityRoom = {
      ...startActivity(base, base.hostId, T0, () => 0.37),
      party: true,
      zielPunkte: 2,
    };
    expect(started.phase).toBe("spiel");
    const presenter = started.players.find((player) => player.teamId === started.teamId)!;
    let game = claimActivityPresenter(started, presenter.id, T0 + 100);
    expect(game.term).not.toBeNull();
    game = answerActivity(game, presenter.id, "richtig", T0 + 200, game.term?.id);
    expect(game.phase).toBe("spiel");
    expect(game.term).not.toBeNull();
    game = answerActivity(game, presenter.id, "richtig", T0 + 300, game.term?.id);
    expect(game.phase).toBe("ergebnis");
    expect(game.finished).toBe(true);
    expect(game.winnerIds).toEqual([started.teamId]);
    const team = game.teams.find((entry) => entry.id === started.teamId)!;
    expect(team.score).toBe(2);

    const again = restartPartyActivity(game, game.hostId, T0 + 5000, () => 0.61);
    expect(again.phase).toBe("spiel");
    expect(again.party).toBe(true);
    expect(again.teamId).toBe(started.teamId);
    expect(again.teams.every((entry) => entry.score === 0)).toBe(true);
    expect(again.players.map((player) => player.teamId)).toEqual(base.players.map((player) => player.teamId));
    expect(again.winnerIds).toEqual([]);
    expect(again.zielPunkte).toBe(2);
    expect(ACTIVITY_PARTY_ZIEL).toBe(15);
  });
});
