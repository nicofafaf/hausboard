import { describe, expect, it } from "vitest";
import {
  activityPauseText,
  advanceActivity,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  joinActivity,
  nextActivityTurn,
  publicActivity,
  setActivityPauseAufloesung,
  startActivity,
  type ActivityRoom,
} from "./engine";

const T0 = 1_700_000_000_000;

function teamLobby(): ActivityRoom {
  const players: Array<[string, string]> = [
    ["a", "Nico"],
    ["b", "Clara"],
  ];
  let room = createActivityRoom({ id: players[0]![0], name: players[0]![1], guest: false }, "1234", T0);
  room = joinActivity(room, { id: players[1]![0], name: players[1]![1], guest: true }, T0);
  return {
    ...room,
    hold: true,
    party: true,
    players: room.players.map((player) => ({ ...player, bereit: true })),
  };
}

/** Team-Partie bis in die Pause nach dem ersten Zug. */
function inPause(): { room: ActivityRoom; presenterId: string; gesucht: { term: string; category: string } } {
  const base = teamLobby();
  let room: ActivityRoom = {
    ...startActivity(base, base.hostId, T0, () => 0.37),
    party: true,
    zielPunkte: 15,
  };
  const presenter = room.players.find((player) => player.teamId === room.teamId)!;
  room = claimActivityPresenter(room, presenter.id, T0 + 100);
  const erste = room.term!;
  room = answerActivity(room, presenter.id, "richtig", T0 + 300, erste.id);
  const gesucht = { term: room.term!.term, category: room.term!.category };
  // Die Zugzeit läuft ab: die Jury öffnet, nach ihrem Timeout endet der Zug und die Pause beginnt.
  const due = room.turnEndsAt ?? T0 + 60_000;
  room = {
    ...room,
    players: room.players.map((player) => ({ ...player, lastSeenAt: due })),
  };
  room = advanceActivity(room, due);
  expect(room.jury).not.toBeNull();
  room = advanceActivity(room, room.jury!.endsAt);
  expect(room.phase).toBe("zug_ende");
  return { room, presenterId: presenter.id, gesucht };
}

describe("Activity: Begriff in der Pause auflösen (A5)", () => {
  it("Standard ist an, der Schalter gehört in die Lobby und der Gastgeber-Person", () => {
    const lobby = teamLobby();
    expect(publicActivity(lobby, "tv", T0).pauseAufloesung).toBe(true);
    expect(() => setActivityPauseAufloesung(lobby, "b", false, T0)).toThrow();
    const aus = setActivityPauseAufloesung(lobby, lobby.hostId, false, T0);
    expect(publicActivity(aus, "tv", T0).pauseAufloesung).toBe(false);
    const an = setActivityPauseAufloesung(aus, lobby.hostId, true, T0);
    expect(publicActivity(an, "tv", T0).pauseAufloesung).toBe(true);

    const started = startActivity(lobby, lobby.hostId, T0, () => 0.37);
    expect(() => setActivityPauseAufloesung(started, started.hostId, false, T0)).toThrow();
  });

  it("in der Pause zeigt nur das Handy der darstellenden Person den Begriff; der TV nie", () => {
    const { room, presenterId, gesucht } = inPause();
    expect(room.phase).toBe("zug_ende");
    const tv = publicActivity(room, "tv", T0 + 1000);
    expect(tv.term).toBeNull();
    expect(tv.aufloesung).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(gesucht.term);

    // Nur am Handy der darstellenden Person – und ohne Begriffsfeld vorher.
    const hand = publicActivity(room, "play", T0 + 1000, presenterId);
    expect(hand.term).toBeNull();
    expect(hand.aufloesung).not.toBeNull();
    expect(hand.aufloesung?.term).toBe(gesucht.term);
    expect(hand.aufloesung?.text).toBe(
      activityPauseText({ term: gesucht.term, category: gesucht.category as never }),
    );
    expect(hand.aufloesung?.text.startsWith(`Gesucht war „${gesucht.term}“ – `)).toBe(true);
    expect(hand.aufloesung?.text.endsWith(".")).toBe(true);

    // Alle anderen Handys sehen den Begriff nicht.
    const andere = publicActivity(room, "play", T0 + 1000, "b");
    expect(andere.aufloesung).toBeNull();
    expect(JSON.stringify(andere)).not.toContain(gesucht.term);
  });

  it("vor dem Zugende bleibt der Begriff geheim", () => {
    const base = teamLobby();
    let room: ActivityRoom = { ...startActivity(base, base.hostId, T0, () => 0.37), party: true, zielPunkte: 15 };
    const presenter = room.players.find((player) => player.teamId === room.teamId)!;
    room = claimActivityPresenter(room, presenter.id, T0 + 100);
    const tv = publicActivity(room, "tv", T0 + 200);
    expect(tv.term).toBeNull();
    expect(tv.aufloesung).toBeNull();
  });

  it("mit Schalter aus bleibt die Bühne in der Pause still", () => {
    const { room, presenterId } = inPause();
    const still = { ...room, pauseAufloesung: false };
    const tv = publicActivity(still, "tv", T0 + 1000);
    expect(tv.pauseAufloesung).toBe(false);
    expect(tv.aufloesung).toBeNull();
    expect(publicActivity(still, "play", T0 + 1000, presenterId).aufloesung).toBeNull();
  });

  it("nach der Pause ist der Begriff wieder aus dem öffentlichen Zustand", () => {
    const { room } = inPause();
    const weiter = nextActivityTurn(room, room.hostId, T0 + 13_000);
    expect(weiter.phase).toBe("spiel");
    expect(weiter.pauseTerm).toBeNull();
    const tv = publicActivity(weiter, "tv", T0 + 13_100);
    expect(tv.aufloesung).toBeNull();
    expect(tv.term).toBeNull();
  });

  it("die Zeile nennt die Art des Zeigens", () => {
    expect(activityPauseText({ term: "Sonne", category: "zeichnen" })).toBe(
      "Gesucht war „Sonne“ – gezeichnet, nicht gesprochen.",
    );
    expect(activityPauseText({ term: "Brücke", category: "pantomime" })).toBe(
      "Gesucht war „Brücke“ – ohne Worte gezeigt.",
    );
    expect(activityPauseText({ term: "Hafen", category: "beschreiben" })).toBe(
      "Gesucht war „Hafen“ – mit Worten erklärt, ohne den Begriff zu nennen.",
    );
  });
});
