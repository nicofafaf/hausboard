import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../engine";
import type { SpielabendRoom } from "../types";
import type { ZeigerState } from "../rallye/minigames/zeiger";
import {
  SPIELABEND_DISCIPLINES,
  advanceSpielabend,
  restartSpielabend,
  spielabendDisziplin,
  spielabendEingabe,
  spielabendPodium,
  spielabendRollen,
  startSpielabend,
} from "./logic";

const NOW = 1_800_000_000_000;

function abend(): SpielabendRoom {
  const host = { id: "p:a", name: "Nico", guest: false };
  let room = createRoom("spielabend", host, "4321", NOW) as SpielabendRoom;
  room = joinRoom(room, { id: "p:b", name: "Selina", guest: false }, NOW) as SpielabendRoom;
  return startRoom(room, "p:a", NOW) as SpielabendRoom;
}

/** Spielt eine Minispiel-Disziplin ohne Eingaben durch: Annonce, Spiel, Ergebnis, Zwischenstand. */
function skipDiscipline(room: SpielabendRoom): SpielabendRoom {
  let next = advanceSpielabend(room, room.nextAt!);
  next = advanceSpielabend(next, next.minigame!.endsAt);
  next = advanceSpielabend(next, next.nextAt!);
  next = advanceSpielabend(next, next.nextAt!);
  return next;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Spielabend", () => {
  it("spielt die feste Folge aus fünf Minispielen und der Hausrallye", () => {
    expect(SPIELABEND_DISCIPLINES).toEqual([
      "zeiger",
      "schaetzung",
      "farbfolge",
      "schnelltippen",
      "wippe",
      "rallye",
    ]);

    let room = abend();
    const gesehen: string[] = [spielabendDisziplin(room)];
    for (let step = 0; step < 5; step += 1) {
      room = skipDiscipline(room);
      gesehen.push(spielabendDisziplin(room));
    }
    expect(gesehen).toEqual([...SPIELABEND_DISCIPLINES]);
    expect(room.index).toBe(5);
    expect(room.rallye).not.toBeNull();
  });

  it("vergibt pro Disziplin 2 und 1 Punkt und sammelt sie über den Abend", () => {
    // Fester Zufall: Zeiger beginnt links (Versatz 0), Startwerte sind damit berechenbar.
    vi.spyOn(Math, "random").mockReturnValue(0);
    let room = abend();
    room = advanceSpielabend(room, room.nextAt!);
    expect(room.phase).toBe("minispiel");

    const state = room.minigame!.state as ZeigerState;
    const mitte = state.startedAt + ((600 - state.offsetMs + 2400) % 2400);
    room = spielabendEingabe(room, "p:a", { kind: "stop" }, mitte);
    room = spielabendEingabe(room, "p:b", { kind: "stop" }, state.startedAt);

    room = advanceSpielabend(room, room.minigame!.endsAt);
    expect(room.phase).toBe("minispiel_ergebnis");
    expect(room.scores["p:a"]).toBe(2);
    expect(room.scores["p:b"]).toBe(1);
    expect(room.lastResult?.punkte).toEqual({ "p:a": 2, "p:b": 1 });

    room = advanceSpielabend(room, room.nextAt!);
    expect(room.phase).toBe("zwischenstand");
    const zwischenstand = publicRoom(room, "tv", room.phaseAt);
    expect(zwischenstand.spielabend?.standings[0].name).toBe("Nico");
    expect(zwischenstand.spielabend?.standings[0].value).toBe(2);

    room = advanceSpielabend(room, room.nextAt!);
    expect(spielabendDisziplin(room)).toBe("schaetzung");
    expect(room.scores["p:a"]).toBe(2);
  });

  it("wertet die Hausrallye als letzte Disziplin und stellt das Podest auf", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    let room = abend();
    for (let step = 0; step < 5; step += 1) room = skipDiscipline(room);
    expect(spielabendDisziplin(room)).toBe("rallye");

    let t = room.phaseAt;
    let guard = 0;
    while (!room.finished && guard < 400) {
      guard += 1;
      if (room.phase === "brett" && room.rallye) {
        const turn = room.rallye.players[room.rallye.turnIndex].id;
        room = spielabendRollen(room, turn, t);
        t += 5;
        continue;
      }
      if (room.nextAt === null) break;
      t = Math.max(t, room.nextAt);
      room = advanceSpielabend(room, t);
    }

    expect(room.finished).toBe(true);
    expect(room.phase).toBe("ergebnis");
    expect(room.podium).not.toBeNull();
    expect(room.podium![0].place).toBe(1);
    expect(room.podium!.map((row) => row.points).sort((a, b) => a - b)).toEqual(
      [...room.players.map((player) => room.scores[player.id])].sort((a, b) => a - b),
    );
    const view = publicRoom(room, "tv", t);
    expect(view.spielabend?.podium).toHaveLength(2);
  });

  it("teilt Platzierungen bei gleichem Punktestand", () => {
    const room = abend();
    room.scores = { "p:a": 5, "p:b": 3 };
    room.players.push({ id: "p:c", name: "Lukas", guest: false });
    room.scores["p:c"] = 5;
    const podium = spielabendPodium(room);
    expect(podium.map((row) => [row.name, row.place])).toEqual([
      ["Lukas", 1],
      ["Nico", 1],
      ["Selina", 3],
    ]);
  });

  it("lässt Gäste nicht eröffnen und nicht starten", () => {
    expect(() =>
      createRoom("spielabend", { id: "g:1", name: "Gast", guest: true }, "9999", NOW),
    ).toThrow();

    const host = { id: "p:a", name: "Nico", guest: false };
    let room = createRoom("spielabend", host, "4321", NOW) as SpielabendRoom;
    expect(() => startSpielabend(room, "p:a", NOW)).toThrow(/mindestens zwei/);

    room = joinRoom(room, { id: "g:1", name: "Gast", guest: true }, NOW) as SpielabendRoom;
    // Gäste dürfen mitspielen, aber niemanden starten lassen.
    expect(() => startSpielabend(room, "g:1", NOW)).toThrow();
    expect(startSpielabend(room, "p:a", NOW).phase).toBe("minispiel_ankuendigung");
  });

  it("setzt beim Nochmal alles zurück und beginnt bei der ersten Disziplin", () => {
    const room = abend();
    room.scores = { "p:a": 9, "p:b": 4 };
    room.index = 3;
    const neu = restartSpielabend(room, "p:a", NOW + 1000);
    expect(neu.scores).toEqual({ "p:a": 0, "p:b": 0 });
    expect(neu.index).toBe(0);
    expect(spielabendDisziplin(neu)).toBe("zeiger");
    expect(neu.phase).toBe("minispiel_ankuendigung");
  });
});
