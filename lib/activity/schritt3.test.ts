import { describe, expect, it } from "vitest";
import {
  ACTIVITY_OFFEN_MS,
  activityBeginneZug,
  addActivityGuest,
  advanceActivity,
  buzzActivity,
  buzzerWertungActivity,
  createActivityRoom,
  errateActivity,
  finishBoardCard,
  joinActivity,
  publicActivity,
  setActivityFigur,
  setActivityModus,
  setActivityTeam,
  setActivityTeamCount,
  startBoardActivity,
  voteActivityJury,
  waehleRisiko,
  type ActivityRoom,
} from "./engine";
import { BEGRIFF_TERMS } from "./begriffe";
import { ACTIVITY_CATEGORIES, normalizeTerm } from "./pool";

const TV = { id: "tv:1", name: "TV", guest: false };
const NICO = { id: "p:nico", name: "Nico", guest: false };
const LUKAS = { id: "p:lukas", name: "Lukas", guest: false };
const CLARA = { id: "p:clara", name: "Clara", guest: false };
const T0 = 1_700_000_000_000;
const seeded = (seed = 11) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function dreiTeams(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = joinActivity(room, CLARA, T0);
  room = setActivityTeamCount(room, TV.id, 3, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityTeam(room, CLARA.id, "t3", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  room = setActivityFigur(room, CLARA.id, "feder", "licht", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  return room;
}

function zweiTeams(): ActivityRoom {
  let room = createActivityRoom(TV, "1234", T0);
  room = { ...room, players: [], hostId: TV.id, hold: true };
  room = joinActivity(room, NICO, T0);
  room = joinActivity(room, LUKAS, T0);
  room = setActivityTeam(room, NICO.id, "t1", T0);
  room = setActivityTeam(room, LUKAS.id, "t2", T0);
  room = setActivityFigur(room, NICO.id, "funke", "messing", T0);
  room = setActivityFigur(room, LUKAS.id, "laterne", "moos", T0);
  room = setActivityModus(room, TV.id, "klassik", T0);
  return room;
}

function frisch(room: ActivityRoom, at: number): ActivityRoom {
  return {
    ...room,
    players: room.players.map((player) => ({ ...player, lastSeenAt: at })),
  };
}

function teamFeld(room: ActivityRoom, teamId: string, feld: number): ActivityRoom {
  return {
    ...room,
    teams: room.teams.map((team) => (team.id === teamId ? { ...team, feld } : team)),
    players: room.players.map((player) =>
      player.teamId === teamId ? { ...player, feld } : player,
    ),
  };
}

const NOW = T0 + 5000;

/** Klassik-Partie, Team 1 steht auf dem Doppel-Feld 5 (32er-Brett) und ist am Zug. */
function offeneRundeKarte(base: ActivityRoom = dreiTeams()): ActivityRoom {
  let room = startBoardActivity(base, TV.id, T0 + 1000, seeded());
  room = teamFeld(room, "t1", 5);
  room = activityBeginneZug(room, NOW - 2000);
  expect(room.step).toBe("offen");
  room = advanceActivity(room, NOW - 2000 + ACTIVITY_OFFEN_MS);
  expect(room.step).toBe("karte");
  expect(room.offeneRunde).toBe(true);
  expect(room.termPunkte).toBe(6);
  return frisch(room, NOW);
}

describe("Activity Schritt 3: Offene Runde und Buzzer", () => {
  it("zeigt am TV und an anderen Handys nie den Begriff, nur der Darsteller bekommt ihn", () => {
    const room = offeneRundeKarte();
    const wort = room.term!.term;
    const tv = publicActivity(room, "tv", NOW);
    expect(tv.term).toBeNull();
    expect(JSON.stringify(tv)).not.toContain(wort);
    const fremd = publicActivity(room, "play", NOW, LUKAS.id);
    expect(fremd.term).toBeNull();
    expect(JSON.stringify(fremd)).not.toContain(wort);
    const dritter = publicActivity(room, "play", NOW, CLARA.id);
    expect(dritter.term).toBeNull();
    expect(JSON.stringify(dritter)).not.toContain(wort);
    const darsteller = publicActivity(room, "play", NOW, NICO.id);
    expect(darsteller.term?.term).toBe(wort);
    expect(darsteller.me?.isPresenter).toBe(true);
  });

  it("sperrt den Buzzer atomar: bei gleichzeitigem Tippen gewinnt genau einer", () => {
    const room = offeneRundeKarte();
    const erste = buzzActivity(room, LUKAS.id, NOW);
    expect(erste.buzzer?.playerId).toBe(LUKAS.id);
    expect(erste.buzzer?.teamId).toBe("t2");
    expect(() => buzzActivity(erste, CLARA.id, NOW)).toThrow(/zuerst/);
    expect(() => buzzActivity(erste, LUKAS.id, NOW)).toThrow(/zuerst/);
    // Aus demselben Ausgangszustand gewinnt Clara genauso eindeutig.
    const andere = buzzActivity(room, CLARA.id, NOW);
    expect(andere.buzzer?.playerId).toBe(CLARA.id);
    expect(() => buzzActivity(andere, LUKAS.id, NOW)).toThrow(/zuerst/);
  });

  it("friert die Uhr ein, lässt Zeitablauf nicht feuern und setzt sie nach Falsch korrekt fort", () => {
    const room = offeneRundeKarte();
    const ende = room.turnEndsAt!;
    const buzzAt = NOW - 500;
    const gebuzzert = buzzActivity(room, LUKAS.id, buzzAt);
    const rest = ende - buzzAt;
    expect(gebuzzert.turnEndsAt).toBe(ende);
    expect(gebuzzert.buzzerRestMs).toBe(rest);
    expect(publicActivity(gebuzzert, "tv", buzzAt + 400).endsAt).toBe(buzzAt + 400 + rest);
    // Weit nach Ablauf der ursprünglichen Zeit passiert nichts, solange der Buzzer offen ist.
    const spaeter = advanceActivity(gebuzzert, ende + 60_000);
    expect(spaeter.step).toBe("karte");
    expect(spaeter.buzzer?.playerId).toBe(LUKAS.id);
    expect(spaeter.phase).toBe("spiel");

    const falschAt = buzzAt + 1000;
    const falsch = buzzerWertungActivity(gebuzzert, TV.id, "falsch", falschAt);
    expect(falsch.step).toBe("karte");
    expect(falsch.buzzer).toBeNull();
    expect(falsch.buzzerRestMs).toBeNull();
    expect(falsch.buzzerGesperrt).toEqual(["t2"]);
    expect(falsch.turnEndsAt).toBe(falschAt + rest);
    expect(() => buzzActivity(falsch, LUKAS.id, falschAt + 10)).toThrow(/gesperrt/);
    const clara = buzzActivity(falsch, CLARA.id, falschAt + 20);
    expect(clara.buzzer?.teamId).toBe("t3");
    // Die Uhr läuft nach Falsch bis zum Ablauf weiter und beendet dann den Zug.
    const nachAblauf = advanceActivity(falsch, falschAt + rest + 1);
    expect(nachAblauf.step).toBe("aufloesung");
    expect(nachAblauf.term?.id).toBe(room.term?.id);
    expect(publicActivity(nachAblauf, "tv", falschAt + rest + 2).term?.id).toBe(room.term?.id);
    const danach = advanceActivity(nachAblauf, nachAblauf.aufloesung!.endsAt);
    expect(danach.step).not.toBe("karte");
    expect(danach.term).toBeNull();
  });

  it("gibt bei Richtig nur dem Buzzer-Team 6 Felder und erlaubt den Zielgewinn", () => {
    let room = offeneRundeKarte();
    room = teamFeld(room, "t1", 5);
    room = teamFeld(room, "t2", 26);
    room = buzzActivity(room, LUKAS.id, NOW);
    const gewonnen = buzzerWertungActivity(room, TV.id, "richtig", NOW + 500);
    expect(gewonnen.step).toBe("aufloesung");
    expect(gewonnen.aufloesung?.sieg).toBe(true);
    expect(gewonnen.aufloesung?.schritte).toBe(6);
    expect(gewonnen.aufloesung?.gold).toBe(true);
    expect(gewonnen.term?.id).toBe(room.term?.id);
    const ergebnis = advanceActivity(gewonnen, gewonnen.aufloesung!.endsAt);
    expect(ergebnis.phase).toBe("ergebnis");
    expect(ergebnis.winnerPlayerId).toBe(LUKAS.id);
    expect(ergebnis.teams.find((team) => team.id === "t2")?.feld).toBe(31);
    expect(gewonnen.teams.find((team) => team.id === "t2")?.feld).toBe(31);
    expect(gewonnen.teams.find((team) => team.id === "t1")?.feld).toBe(5);
    expect(gewonnen.teams.find((team) => team.id === "t1")?.score).toBe(0);
  });

  it("lässt ein Gegner-Team 6 Felder stehlen und beendet den Zug, wenn alle gesperrt sind", () => {
    let room = offeneRundeKarte(zweiTeams());
    room = buzzActivity(room, LUKAS.id, NOW);
    const geteilt = buzzerWertungActivity(room, TV.id, "falsch", NOW + 100);
    // Kein weiteres Team mehr übrig: Zug endet mit 0 Punkten, Team 1 bleibt auf Feld 5.
    // Der Begriff bleibt für die Auflösung erhalten und wird jetzt enthüllt.
    expect(geteilt.step).toBe("aufloesung");
    expect(geteilt.aufloesung?.art).toBe("verstoss");
    expect(geteilt.term?.id).toBe(room.term?.id);
    expect(geteilt.offeneRunde).toBe(false);
    expect(geteilt.teams.find((team) => team.id === "t1")?.feld).toBe(5);
    expect(geteilt.teams.find((team) => team.id === "t2")?.feld).toBe(0);
    expect(publicActivity(geteilt, "tv", NOW + 101).term?.id).toBe(room.term?.id);
    const weiter = advanceActivity(geteilt, geteilt.aufloesung!.endsAt);
    expect(weiter.phase).toBe("spiel");
    expect(weiter.term).toBeNull();
    expect(weiter.turnPlayerId).toBe(LUKAS.id);

    let drei = offeneRundeKarte();
    drei = buzzActivity(drei, LUKAS.id, NOW);
    const falsch = buzzerWertungActivity(drei, TV.id, "falsch", NOW + 100);
    expect(falsch.step).toBe("karte");
    const clara = buzzActivity(falsch, CLARA.id, NOW + 200);
    const steal = buzzerWertungActivity(clara, TV.id, "richtig", NOW + 300);
    expect(steal.teams.find((team) => team.id === "t3")?.feld).toBe(6);
    expect(steal.teams.find((team) => team.id === "t3")?.score).toBe(6);
    expect(steal.teams.find((team) => team.id === "t1")?.feld).toBe(5);
    expect(steal.teams.find((team) => team.id === "t2")?.feld).toBe(0);
  });

  it("erlaubt dem Darsteller die Buzzer-Entscheidung und lässt nur den ersten Treffer zu", () => {
    const room = offeneRundeKarte();
    const gebuzzert = buzzActivity(room, CLARA.id, NOW);
    const richtig = buzzerWertungActivity(gebuzzert, NICO.id, "richtig", NOW + 200);
    expect(richtig.teams.find((team) => team.id === "t3")?.feld).toBe(6);
    expect(() => buzzerWertungActivity(richtig, TV.id, "falsch", NOW + 201)).toThrow();
    expect(() => buzzerWertungActivity(gebuzzert, LUKAS.id, "richtig", NOW + 200)).toThrow(/TV oder Darsteller/);
  });

  it("lässt das Admin-Handy nur für Teams ohne aktives Handy buzzern", () => {
    let room = zweiTeams();
    // Team 2 hat zwei aktive Handys (Nico, Lukas); der aktive Darsteller ist ein Gast ohne Handy in Team 1.
    room = setActivityTeam(room, NICO.id, "t2", T0);
    room = addActivityGuest(room, TV.id, "Gast", "t1", T0);
    const gast = room.players.find((player) => player.name === "Gast")!;
    room = { ...room, players: [gast, ...room.players.filter((player) => player.id !== gast.id)] };
    room = startBoardActivity(room, TV.id, T0 + 1000, seeded());
    room = teamFeld(room, "t1", 5);
    room = activityBeginneZug(room, NOW - 2000);
    room = advanceActivity(room, NOW - 2000 + ACTIVITY_OFFEN_MS);
    expect(room.turnPlayerId).toBe(gast.id);
    expect(publicActivity(room, "play", NOW, NICO.id).adminId).toBe(NICO.id);
    // Team 2 hat mit Nico ein aktives Handy: Admin darf nicht stellvertretend buzzern.
    expect(() => buzzActivity(room, NICO.id, NOW, "t2")).toThrow(/eigenes Handy/);
    // Nicht-Admin darf nicht stellvertretend buzzern.
    expect(() => buzzActivity(room, LUKAS.id, NOW, "t1")).toThrow(/Admin-Handy/);
    // Team 1 hat nur den Gast ohne Handy: Admin springt ein und zählt für Team 1.
    const fallback = buzzActivity(room, NICO.id, NOW, "t1");
    expect(fallback.buzzer?.teamId).toBe("t1");
    expect(fallback.buzzer?.vertretung).toBe(true);
    expect(fallback.buzzer?.teamName).toBe("Wettmeister");
    const gewertet = buzzerWertungActivity(fallback, TV.id, "richtig", NOW + 100);
    expect(gewertet.teams.find((team) => team.id === "t1")?.feld).toBe(11);
  });

  it("wertet normale Falsch-Antwort, Zeitablauf und Verstoß mit 0 Punkten ohne Feldverlust", () => {
    const basis = teamFeld(startBoardActivity(zweiTeams(), TV.id, T0 + 1000, seeded()), "t1", 7);
    let room = waehleRisiko(basis, NICO.id, 4, NOW, seeded());
    expect(room.step).toBe("karte");
    expect(room.term?.stufe).toBe(4);
    expect(room.term?.category ?? "").toMatch(/^(zeichnen|pantomime|beschreiben)$/);
    // Nur der Darsteller wählt Risiko.
    expect(() => waehleRisiko(room, LUKAS.id, 4, NOW + 10, seeded())).toThrow();
    const wertung = finishBoardCard(room, NICO.id, NOW + 100);
    expect(wertung.step).toBe("aufloesung");
    expect(wertung.jury).toBeNull();
    expect(wertung.aufloesung?.punkte).toBe(0);
    const weiter = advanceActivity(wertung, wertung.aufloesung!.endsAt);
    expect(weiter.teams.find((team) => team.id === "t1")?.feld).toBe(7);
    expect(weiter.players.find((player) => player.id === NICO.id)?.feld).toBe(7);

    const zeit = waehleRisiko(basis, NICO.id, 5, NOW + 500, seeded());
    const vorbei = advanceActivity(zeit, zeit.turnEndsAt! + 1);
    // Klassik 0:00: keine Jury, 0 Punkte, Figur bleibt, Begriff wird enthüllt.
    expect(vorbei.jury).toBeNull();
    expect(vorbei.step).toBe("aufloesung");
    expect(vorbei.term?.id).toBe(zeit.term?.id);
    expect(vorbei.aufloesung?.outcome).toBe("zeit");
    expect(vorbei.aufloesung?.punkte).toBe(0);
    expect(vorbei.teams.find((team) => team.id === "t1")?.feld).toBe(7);
    expect(vorbei.phase).toBe("spiel");
    const nachZeit = advanceActivity(vorbei, vorbei.aufloesung!.endsAt);
    expect(nachZeit.term).toBeNull();
    expect(nachZeit.step).toBe("risiko");

    // Verstoß über die Mehrheits-Jury: 0 Punkte, kein Feldverlust.
    const versuch = waehleRisiko(basis, NICO.id, 3, NOW + 900, seeded());
    const jury = errateActivity(versuch, NICO.id, NOW + 950, versuch.term!.id);
    const verstoss = voteActivityJury(jury, LUKAS.id, "verstoss", NOW + 1000, versuch.term!.id);
    expect(verstoss.step).toBe("aufloesung");
    expect(verstoss.aufloesung?.art).toBe("verstoss");
    expect(verstoss.teams.find((team) => team.id === "t1")?.feld).toBe(7);
    expect(verstoss.teams.find((team) => team.id === "t1")?.score).toBe(0);
  });

  it("erhält Begriff, Restzeit und Sperren bei einem Darsteller-Reload", () => {
    const room = offeneRundeKarte();
    const buzz = buzzActivity(room, LUKAS.id, NOW);
    const falsch = buzzerWertungActivity(buzz, TV.id, "falsch", NOW + 100);
    expect(falsch.buzzerGesperrt).toEqual(["t2"]);
    expect(falsch.turnEndsAt).not.toBeNull();
    // Neues Handy desselben Darstellers liest denselben Raumzustand.
    const neu = publicActivity(falsch, "play", NOW + 150, NICO.id);
    expect(neu.term?.id).toBe(room.term?.id);
    expect(neu.presenter?.id).toBe(NICO.id);
    expect(neu.buzzerGesperrt).toEqual(["t2"]);
    expect(neu.endsAt).toBe(falsch.turnEndsAt);
    expect(neu.step).toBe("karte");
    expect(neu.offeneRunde).toBe(true);
  });
});

describe("Activity Schritt 3: Klassik-Pool", () => {
  it("liefert Wörter für alle drei Arten und Stufen 3/4/5 ohne Doppelung", () => {
    expect(BEGRIFF_TERMS.length).toBeGreaterThan(1000);
    const terms = BEGRIFF_TERMS.map((entry) => normalizeTerm(entry.term));
    expect(new Set(terms).size).toBe(terms.length);
    const ids = BEGRIFF_TERMS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const category of ACTIVITY_CATEGORIES) {
      for (const stufe of [3, 4, 5] as const) {
        const treffer = BEGRIFF_TERMS.filter(
          (entry) => entry.category === category && entry.stufe === stufe,
        );
        expect(treffer.length).toBeGreaterThanOrEqual(30);
      }
    }
    const sechs = BEGRIFF_TERMS.filter((entry) => entry.category === "beschreiben" && entry.stufe === 5);
    expect(sechs.length).toBeGreaterThanOrEqual(100);
    const tabu = BEGRIFF_TERMS.filter((entry) => entry.id.startsWith("tabu-5-"));
    expect(tabu.length).toBeGreaterThanOrEqual(60);
    for (const entry of tabu) {
      expect(entry.category).toBe("beschreiben");
      expect(entry.stufe).toBe(5);
      expect(entry.tabuHints?.length).toBeGreaterThanOrEqual(2);
      expect(entry.term.length).toBeLessThanOrEqual(26);
      expect(/\d/.test(entry.term)).toBe(false);
    }
    for (const entry of BEGRIFF_TERMS) {
      expect(entry.stufe === 3 || entry.stufe === 4 || entry.stufe === 5).toBe(true);
    }
  });
});
