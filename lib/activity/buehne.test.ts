import { describe, expect, it } from "vitest";
import {
  activitySchlusszugText,
  activityVorschau,
  advanceActivity,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  endActivityGame,
  joinActivity,
  publicActivity,
  resetActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityModus,
  setActivityTeam,
  startActivity,
  startBoardActivity,
  type ActivityRoom,
} from "./engine";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;

function brettLobby(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  return room;
}

function teamRoom(players: Array<[string, string]> = [["a", "Nico"], ["b", "Clara"]]): ActivityRoom {
  let room = createActivityRoom({ id: players[0]![0], name: players[0]![1], guest: false }, "1234", T0);
  for (const [id, name] of players.slice(1)) {
    room = joinActivity(room, { id, name, guest: true }, T0);
  }
  return {
    ...room,
    hold: true,
    party: true,
    players: room.players.map((player) => ({ ...player, bereit: true })),
  };
}

const die = (wert: number) => () => (wert - 0.5) / 6;

function setFeld(room: ActivityRoom, playerId: string, feld: number): ActivityRoom {
  const teamId = room.players.find((player) => player.id === playerId)?.teamId ?? "t1";
  return {
    ...room,
    teams: room.teams.map((team) => (team.id === teamId ? { ...team, feld } : team)),
    players: room.players.map((player) =>
      player.id === playerId ? { ...player, feld } : player,
    ),
  };
}

describe("Activity: Zielvorschau vor der Runde (A1)", () => {
  it("Lobby: die Team-Partie ist das Ziel, ohne Begriff", () => {
    const tv = publicActivity(brettLobby(), "tv", T0);
    expect(tv.phase).toBe("lobby");
    expect(tv.vorschau).toEqual({
      ziel: "Feld 32",
      siegpunkte: "Wer zuerst im Ziel steht",
      letzterZug: "Kleine Flamme",
      text: "Ziel: Feld 32 · Sieg: Wer zuerst im Ziel steht · Letzter Zug: Kleine Flamme",
    });
    expect(tv.term).toBeNull();
    expect(tv.schlusszug).toBeNull();
  });

  it("Brett: Ziel, Sieg und letzter Zug in einem Satz, ohne Begriff", () => {
    const room = startBoardActivity(brettLobby(), TV.id, T0 + 1000);
    const tv = publicActivity(room, "tv", T0 + 1100);
    expect(tv.phase).toBe("spiel");
    expect(tv.vorschau).toEqual({
      ziel: "Feld 32",
      siegpunkte: "Wer zuerst im Ziel steht",
      letzterZug: "Kleine Flamme",
      text: "Ziel: Feld 32 · Sieg: Wer zuerst im Ziel steht · Letzter Zug: Kleine Flamme",
    });
    expect(tv.term).toBeNull();
    expect(tv.schlusszug).toBeNull();
  });

  it("Brett im Blitz: das Ziel ist Feld 16", () => {
    const lobby = setActivityModus(brettLobby(), TV.id, "blitz", T0);
    const tv = publicActivity(startBoardActivity(lobby, TV.id, T0 + 1000), "tv", T0 + 1100);
    expect(tv.vorschau.ziel).toBe("Feld 16");
    expect(tv.vorschau.text).toContain("Ziel: Feld 16");
  });

  it("Team-Partie: 15 Punkte und der letzte Zug ist ein Team", () => {
    const room = teamRoom();
    const hand = publicActivity(room, "play", T0, "a");
    expect(hand.vorschau).toEqual({
      ziel: "15 Punkte",
      siegpunkte: "Wer zuerst die Zielpunkte holt",
      letzterZug: "Kleine Flamme",
      text: "Ziel: 15 Punkte · Sieg: Wer zuerst die Zielpunkte holt · Letzter Zug: Kleine Flamme",
    });
    expect(hand.schlusszug).toBeNull();
  });
});

describe("Activity: Schlusszug-Bühne (A1)", () => {
  it("Brett: der letzte Wurf wird in einer Zeile erklärt", () => {
    let room = startBoardActivity(brettLobby(), TV.id, T0 + 1000);
    room = setFeld(room, LUKAS.id, 27);
    room = { ...room, turnPlayerId: LUKAS.id, teamId: "t2" };
    let next = rollBoardActivity(room, LUKAS.id, T0 + 5000, die(5));
    next = advanceActivity(next, next.move!.endsAt);
    expect(next.phase).toBe("ergebnis");
    const tv = publicActivity(next, "tv", T0 + 9000);
    expect(tv.schlusszug).toEqual({
      sieger: "Kleine Flamme",
      text: "Letzter Zug: Kleine Flamme würfelte 5 und erreichte Feld 32.",
    });
    // Vor dem Ende gibt es keine Schlussbühne.
    expect(publicActivity(room, "tv", T0 + 5000).schlusszug).toBeNull();
    expect(activitySchlusszugText({
      art: "brett",
      name: "Nico",
      die: null,
      schritte: 3,
      feld: 31,
      punkte: null,
    })).toBe("Letzter Zug: Nico löste eine Karte und erreichte Feld 32.");
  });

  it("Team-Partie: der letzte Zug holte die Siegpunkte", () => {
    const base = teamRoom();
    const started: ActivityRoom = {
      ...startActivity(base, base.hostId, T0, () => 0.37),
      party: true,
      zielPunkte: 2,
    };
    const presenter = started.players.find((player) => player.teamId === started.teamId)!;
    let game = claimActivityPresenter(started, presenter.id, T0 + 100);
    game = answerActivity(game, presenter.id, "richtig", T0 + 200, game.term?.id);
    expect(publicActivity(game, "tv", T0 + 250).schlusszug).toBeNull();
    game = answerActivity(game, presenter.id, "richtig", T0 + 300, game.term?.id);
    expect(game.phase).toBe("ergebnis");
    const tv = publicActivity(game, "tv", T0 + 400);
    expect(tv.schlusszug).toEqual({
      sieger: "Wettmeister",
      text: "Letzter Zug: Wettmeister holte 2 Punkte.",
    });
    // Auch das Handy zeigt dieselbe ruhige Zeile.
    expect(publicActivity(game, "play", T0 + 400, presenter.id).schlusszug?.text).toBe(
      "Letzter Zug: Wettmeister holte 2 Punkte.",
    );
  });

  it("Vorzeitiges Ende und neue Partie: ruhige Zeile, danach wieder leer", () => {
    const base = teamRoom();
    const started: ActivityRoom = {
      ...startActivity(base, base.hostId, T0, () => 0.37),
      party: true,
      zielPunkte: 15,
    };
    const ended = endActivityGame(started, started.hostId, T0 + 500);
    const tv = publicActivity(ended, "tv", T0 + 600);
    expect(tv.phase).toBe("ergebnis");
    expect(tv.schlusszug).toEqual({
      sieger: null,
      text: "Letzter Zug: Die Partie wurde am TV beendet.",
    });
    const again = resetActivity(ended, ended.hostId, T0 + 700);
    expect(publicActivity(again, "tv", T0 + 800).schlusszug).toBeNull();
  });
});

describe("Activity: Zielvorschau als reine Funktion", () => {
  it("bleibt auch im Ergebnis lesbar", () => {
    const base = teamRoom();
    const vorschau = activityVorschau({ ...base, phase: "ergebnis" });
    expect(vorschau.text).toContain("Ziel: 15 Punkte");
  });
});
