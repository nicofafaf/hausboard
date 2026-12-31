import { describe, expect, it } from "vitest";
import {
  ACTIVITY_PARTY_ZIEL,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  joinActivity,
  publicActivity,
  restartPartyActivity,
  setActivityTeamCount,
  addActivityGuest,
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
  it("Wettmeister ist Messing, Kleine Flamme warmes Rot, beide mit Salon-Figur und Symbol", () => {
    const room = readyRoom([
      ["a", "Nico"],
      ["b", "Clara"],
    ]);
    const view = { ...room, phase: "lobby" as const };
    const teams = view.teams;
    expect(teams.map((team) => team.name)).toEqual(["Wettmeister", "Kleine Flamme"]);
    expect(teams.map((team) => team.figur)).toEqual(["wettmeister", "kleine-flamme"]);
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

  it("teilt gerecht auf: 5 auf 2 Teams 3/2, 8 auf 2 Teams 4/4, 12 auf 4 Teams 3/3/3/3", () => {
    const namen = (n: number) => Array.from({ length: n }, (_, i) => [`p${i}`, `Person ${i + 1}`] as [string, string]);
    // 5 Personen, 2 Teams
    let r5 = readyRoom(namen(5));
    r5 = spinActivityTeams(r5, r5.hostId, T0 + 10, () => 0.31);
    expect(sizes(r5).sort()).toEqual([2, 3]);
    // 8 Personen, 2 Teams
    let r8 = readyRoom(namen(8));
    r8 = spinActivityTeams(r8, r8.hostId, T0 + 20, () => 0.57);
    expect(sizes(r8)).toEqual([4, 4]);
    // 12 Personen, 4 Salon-Teams
    let r12 = readyRoom(namen(12));
    r12 = setActivityTeamCount(r12, r12.hostId, 4, T0 + 30);
    r12 = spinActivityTeams(r12, r12.hostId, T0 + 40, () => 0.73);
    expect(sizes(r12)).toEqual([3, 3, 3, 3]);
    expect(r12.teams.map((team) => team.name)).toEqual(["Wettmeister", "Kleine Flamme", "Talerhüter", "Mondwächter"]);
  });

  it("Gast ohne Handy: landet direkt im Team, ist bereit und hat keinen Live-Punkt", () => {
    let room = readyRoom([["a", "Nico"], ["b", "Clara"]]);
    room = setActivityTeamCount(room, room.hostId, 3, T0);
    room = addActivityGuest(room, room.hostId, "Oma", "t3", T0);
    const gast = room.players.find((player) => player.name === "Oma")!;
    expect(gast.teamId).toBe("t3");
    expect(gast.bereit).toBe(true);
    expect(gast.ohneHandy).toBe(true);
    const tv = publicActivity(room, "tv", T0 + 100);
    const oma = tv.players.find((player) => player.name === "Oma")!;
    expect(oma.online).toBe(false);
    expect(oma.ohneHandy).toBe(true);
    expect(tv.teams.find((team) => team.id === "t3")?.name).toBe("Talerhüter");
  });

  it("Team-Anzahl wechselt zwischen 2, 3 und 4; entfernte Teams verteilen ihre Personen", () => {
    let room = readyRoom([["a", "Nico"], ["b", "Clara"], ["c", "Lukas"], ["d", "Mia"]]);
    room = setActivityTeamCount(room, room.hostId, 4, T0);
    expect(room.teams.map((team) => team.name)).toEqual(["Wettmeister", "Kleine Flamme", "Talerhüter", "Mondwächter"]);
    room = setActivityTeamCount(room, room.hostId, 2, T0 + 10);
    expect(room.teams.map((team) => team.name)).toEqual(["Wettmeister", "Kleine Flamme"]);
    expect(room.players.every((player) => player.teamId === "t1" || player.teamId === "t2")).toBe(true);
    expect(() => setActivityTeamCount(room, room.hostId, 5, T0)).toThrow(/Zwei, drei oder vier/);
    expect(() => setActivityTeamCount(room, "p:fremd", 3, T0)).toThrow();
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
