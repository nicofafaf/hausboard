import { describe, expect, it } from "vitest";
import {
  ACTIVITY_BLITZ_TURN_MS,
  ACTIVITY_BLITZ_ZIEL_INDEX,
  ACTIVITY_OFFEN_MS,
  activityBeginneZug,
  activityZielIndex,
  buzzerWertungActivity,
  advanceActivity,
  buzzActivity,
  createActivityRoom,
  errateActivity,
  finishBoardCard,
  joinActivity,
  jokerActivity,
  publicActivity,
  restartBoardActivity,
  rollBoardActivity,
  setActivityFigur,
  setActivityModus,
  setActivityTeam,
  startBoardActivity,
  voteActivityJury,
  waehleRisiko,
} from "./engine";
import { BEGRIFFE, BEGRIFF_KATEGORIEN, BEGRIFF_STUFEN } from "./begriffe";
import { ACTIVITY_CATEGORIES } from "./pool";

const HOST = { id: "p:nico", name: "Nico", guest: false };
const SELINA = { id: "p:selina", name: "Selina", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const T0 = 1_700_000_000_000;
const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function roomWithTwoPlayers() {
  let room = createActivityRoom(HOST, "1234", T0);
  room = joinActivity(room, SELINA, T0);
  if (room.players.find((p) => p.id === SELINA.id)?.teamId !== "t2") {
    room = setActivityTeam(room, SELINA.id, "t2", T0);
  }
  room = setActivityFigur(room, HOST.id, "funke", "messing", T0);
  room = setActivityFigur(room, SELINA.id, "feder", "licht", T0);
  return room;
}

function setTeamFeld(room: ReturnType<typeof createActivityRoom>, teamId: string, feld: number) {
  return {
    ...room,
    teams: room.teams.map((team) => (team.id === teamId ? { ...team, feld } : team)),
    players: room.players.map((player) =>
      player.teamId === teamId ? { ...player, feld } : player,
    ),
  };
}

function klassikRoom() {
  const room = roomWithTwoPlayers();
  return startBoardActivity(setActivityModus(room, HOST.id, "klassik", T0), HOST.id, T0 + 1000, seeded());
}

describe("Begriffe-Bibliothek", () => {
  it("hat mindestens 600 eindeutige Begriffe in 6 Themen und 3 Stufen", () => {
    expect(BEGRIFFE.length).toBeGreaterThanOrEqual(600);
    expect(BEGRIFF_KATEGORIEN).toHaveLength(6);
    expect(BEGRIFF_STUFEN).toEqual([3, 4, 5]);
    expect(new Set(BEGRIFFE.map((e) => e.begriff.toLowerCase())).size).toBe(BEGRIFFE.length);
    for (const kategorie of BEGRIFF_KATEGORIEN) {
      for (const stufe of BEGRIFF_STUFEN) {
        expect(BEGRIFFE.filter((e) => e.kategorie === kategorie && e.stufe === stufe).length).toBeGreaterThanOrEqual(30);
      }
    }
    expect(BEGRIFFE.every((e) => e.tabuHints.length >= 1)).toBe(true);
  });
});

describe("Klassik", () => {
  it("startet mit Risikowahl statt Würfel und zeigt den Begriff nur dem Darsteller", () => {
    let room = klassikRoom();
    expect(room.step).toBe("risiko");
    expect(room.die).toBeNull();
    const vorher = publicActivity(room, "tv", T0 + 1100);
    expect(vorher.term).toBeNull();
    expect(vorher.risiko).toBeNull();

    room = waehleRisiko(room, HOST.id, 4, T0 + 1200, seeded());
    expect(room.step).toBe("karte");
    expect(room.risiko).toBe(4);
    expect(room.termPunkte).toBe(4);
    expect(room.term?.stufe).toBe(4);
    expect(ACTIVITY_CATEGORIES).toContain(room.term?.category);
    expect(room.usedIds).toContain(room.term?.id);
    if (room.term?.category === "beschreiben") {
      expect(room.term?.tabuHints?.length).toBeGreaterThan(0);
    }

    const tv = publicActivity(room, "tv", T0 + 1210);
    expect(tv.term).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(room.term!.term);
    expect(publicActivity(room, "play", T0 + 1210, SELINA.id).term).toBeNull();
    expect(publicActivity(room, "play", T0 + 1210, HOST.id).term?.term).toBe(room.term?.term);
    expect(publicActivity(room, "play", T0 + 1210, HOST.id).me?.jokerAvailable).toBe(true);
  });

  it("öffnet auf dem Doppel-Feld die Offene Runde mit 6 Punkten und lässt nur das Buzzer-Team ziehen", () => {
    let room = klassikRoom();
    // Team 1 steht auf dem Doppel-Feld (Index 5) am Zug.
    room = setTeamFeld(room, "t1", 5);
    room = activityBeginneZug(room, T0 + 1100);
    expect(room.step).toBe("offen");
    expect(room.term).toBeNull();
    room = advanceActivity(room, T0 + 1100 + ACTIVITY_OFFEN_MS);
    expect(room.step).toBe("karte");
    expect(room.offeneRunde).toBe(true);
    expect(room.termPunkte).toBe(6);
    expect(room.risiko).toBeNull();
    const geheimId = room.term!.id;

    // Darsteller darf nicht buzzern, Gegner schon.
    expect(() => buzzActivity(room, HOST.id, T0 + 3200)).toThrow();
    room = buzzActivity(room, SELINA.id, T0 + 3200);
    expect(room.buzzer?.playerId).toBe(SELINA.id);
    expect(room.buzzer?.teamName).toBe("Kleine Flamme");
    expect(room.buzzerRestMs).toBeGreaterThan(0);
    expect(room.turnEndsAt).not.toBeNull();
    expect(publicActivity(room, "tv", T0 + 3300).buzzer?.teamName).toBe("Kleine Flamme");

    room = buzzerWertungActivity(room, HOST.id, "richtig", T0 + 3400);
    expect(room.step).toBe("aufloesung");
    expect(room.aufloesung?.gold).toBe(true);
    expect(room.players.find((p) => p.id === HOST.id)!.feld).toBe(5);
    expect(room.players.find((p) => p.id === SELINA.id)!.feld).toBe(6);
    expect(room.teams.find((t) => t.id === "t2")!.score).toBe(6);
    expect(room.usedIds).toContain(geheimId);
    room = advanceActivity(room, room.aufloesung!.endsAt);
    // Danach ist Team 2 dran; es steht auf Feld 6 (kein Doppel-Feld) und wählt normal Risiko.
    expect(room.turnPlayerId).toBe(SELINA.id);
    expect(room.step).toBe("risiko");

    // Joker: einmal pro Team, serverseitig neuer Begriff.
    let jokerRoom = klassikRoom();
    jokerRoom = waehleRisiko(jokerRoom, HOST.id, 4, T0 + 1200, seeded());
    const alt = jokerRoom.term!.term;
    jokerRoom = jokerActivity(jokerRoom, HOST.id, T0 + 1300);
    expect(jokerRoom.term!.term).not.toBe(alt);
    expect(jokerRoom.jokerUsedBy).toContain("team:t1");
    expect(() => jokerActivity(jokerRoom, HOST.id, T0 + 1400)).toThrow();
  });

  it("Verstoß über die Jury gibt in Klassik 0 Punkte und kein Feld zurück", () => {
    let room = klassikRoom();
    room = setTeamFeld(room, "t1", 6);
    room = waehleRisiko(room, HOST.id, 3, T0 + 1200, seeded());
    const jury = errateActivity(room, HOST.id, T0 + 1250, room.term!.id);
    room = voteActivityJury(jury, SELINA.id, "verstoss", T0 + 1400, room.term!.id);
    expect(room.step).toBe("aufloesung");
    expect(room.aufloesung?.art).toBe("verstoss");
    expect(room.aufloesung?.punkte).toBe(0);
    expect(room.players.find((p) => p.id === HOST.id)!.feld).toBe(6);
    expect(room.players.find((p) => p.id === HOST.id)!.punkte).toBe(0);
    expect(room.usedIds.length).toBe(1);
    const danach = advanceActivity(room, room.aufloesung!.endsAt);
    expect(danach.players.find((p) => p.id === HOST.id)!.feld).toBe(6);
    expect(danach.step).toBe("risiko");
  });

  it("setzt usedIds erst nach komplettem Durchlauf zurück", () => {
    const room = klassikRoom();
    expect(room.usedIds).toHaveLength(0);
    const next = startBoardActivity(
      setActivityModus(roomWithTwoPlayers(), HOST.id, "klassik", T0),
      HOST.id,
      T0 + 1000,
      seeded(),
    );
    expect(next.usedIds).toHaveLength(0);
  });
});

describe("Blitz-Party", () => {
  it("hat 30 s Timer, Ziel Feld 16 und Sieg beim Überschreiten", () => {
    const base = setActivityModus(roomWithTwoPlayers(), HOST.id, "blitz", T0);
    let room = startBoardActivity(base, HOST.id, T0 + 1000, seeded());
    expect(room.modus).toBe("blitz");
    expect(room.turnMs).toBe(ACTIVITY_BLITZ_TURN_MS);
    expect(activityZielIndex(room)).toBe(ACTIVITY_BLITZ_ZIEL_INDEX);
    expect(room.step).toBe("wurf");
    room = setTeamFeld(room, "t1", 13);
    room = rollBoardActivity(room, HOST.id, T0 + 1100, () => 0.99); // 6
    expect(room.move?.to).toBe(ACTIVITY_BLITZ_ZIEL_INDEX);
    const won = advanceActivity(room, room.move!.endsAt);
    expect(won.phase).toBe("ergebnis");
    expect(won.winnerPlayerId).toBe(HOST.id);
    expect(won.players.find((p) => p.id === HOST.id)!.feld).toBe(15);
  });

  it("übernimmt Einstellungen beim Nochmal und behält den Modus", () => {
    let room = klassikRoom();
    room = waehleRisiko(room, HOST.id, 3, T0 + 1200, seeded());
    room = finishBoardCard(room, HOST.id, T0 + 1300);
    expect(room.step).toBe("aufloesung");
    room = {
      ...room,
      phase: "ergebnis",
      finished: true,
    };
    const neu = restartBoardActivity(room, HOST.id, T0 + 5000, seeded());
    expect(neu.modus).toBe("klassik");
    expect(neu.step).toBe("risiko");
    expect(neu.verstoesse).toHaveLength(0);
    expect(neu.jokerUsedBy).toHaveLength(0);
  });
});

describe("Solo-Schutz", () => {
  it("bewertet die eigene Aufgabe nicht am Handy und lässt Punkte nur über den TV zu", () => {
    let room = startBoardActivity(roomWithTwoPlayers(), HOST.id, T0 + 1000, seeded());
    expect(room.modus).toBe("solo");
    room = rollBoardActivity(room, HOST.id, T0 + 1100, () => 0); // 1
    const nachLauf = advanceActivity(room, room.move!.endsAt);
    const nachFeld = advanceActivity(nachLauf, (nachLauf.nextAt ?? 0) + 1);
    expect(nachFeld.step).toBe("karte");
    expect(publicActivity(nachFeld, "play", T0 + 1500, SELINA.id).term).toBeNull();
    expect(publicActivity(nachFeld, "play", T0 + 1500, HOST.id).term).not.toBeNull();
    const wertung = finishBoardCard(nachFeld, HOST.id, T0 + 1800);
    // Fertig heißt 0 Punkte ohne Jury; kein Handy bewertet selbst.
    expect(wertung.step).toBe("aufloesung");
    expect(wertung.jury).toBeNull();
    expect(wertung.aufloesung?.punkte).toBe(0);
    expect(() => voteActivityJury(wertung, SELINA.id, "ok", T0 + 2000)).toThrow();
  });
});

describe("Klassik-Vorauswahl nach Personenzahl", () => {
  it("wählt bei 4 Personen automatisch Klassik, bei 2 bis 3 bleibt Würfel-Solo", () => {
    let room = createActivityRoom(HOST, "5555", T0);
    expect(room.modus).toBe("solo");
    room = joinActivity(room, SELINA, T0);
    expect(room.players).toHaveLength(2);
    expect(room.modus).toBe("solo");
    room = joinActivity(room, LUKAS, T0);
    expect(room.players).toHaveLength(3);
    expect(room.modus).toBe("solo");
    room = joinActivity(room, { id: "p:mia", name: "Mia", guest: false }, T0);
    expect(room.players).toHaveLength(4);
    expect(room.modus).toBe("klassik");
    expect(publicActivity(room, "tv", T0).modus).toBe("klassik");
  });

  it("lässt die TV-Lobby-Wahl sichtbar änderbar: manuell Solo bleibt auch beim 5. Beitritt", () => {
    let room = createActivityRoom(HOST, "5556", T0);
    room = joinActivity(room, SELINA, T0);
    room = joinActivity(room, LUKAS, T0);
    room = joinActivity(room, { id: "p:mia", name: "Mia", guest: false }, T0);
    expect(room.modus).toBe("klassik");
    room = setActivityModus(room, HOST.id, "solo", T0 + 10);
    expect(room.modus).toBe("solo");
    room = joinActivity(room, { id: "p:ben", name: "Ben", guest: false }, T0 + 20);
    expect(room.modus).toBe("solo");
    room = setActivityModus(room, HOST.id, "klassik", T0 + 30);
    expect(room.modus).toBe("klassik");
  });
});
