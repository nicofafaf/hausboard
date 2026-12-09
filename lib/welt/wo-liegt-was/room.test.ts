import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../../games/engine";
import type { WoLiegtWasRoom } from "../../games/types";
import { goldRadiusKm } from "./logic";
import {
  PIN_QUESTION_MS,
  PIN_REVEAL_MS,
  advancePinRoom,
  nextPinPlace,
  setPinRoom,
} from "./room";

const T = 1_800_000_000_000;
const host = { id: "p:host", name: "Nico", guest: false };
const guest = { id: "p:gast", name: "Selina", guest: false };

function room(): WoLiegtWasRoom {
  let next = createRoom("woliegtwas", host, "7351", T) as WoLiegtWasRoom;
  next = joinRoom(next, guest, T + 1) as WoLiegtWasRoom;
  return startRoom(next, host.id, T + 2) as WoLiegtWasRoom;
}

describe("Wo liegt was? – Raum", () => {
  it("tritt per Code bei und startet erst mit zwei Personen", () => {
    let next = createRoom("woliegtwas", host, "7352", T) as WoLiegtWasRoom;
    expect(next.phase).toBe("lobby");
    expect(() => startRoom(next, host.id, T + 2)).toThrow(/zwei Personen/);
    next = joinRoom(next, guest, T + 1) as WoLiegtWasRoom;
    next = startRoom(next, host.id, T + 2) as WoLiegtWasRoom;
    expect(next.players).toHaveLength(2);
    expect(next.phase).toBe("frage");
    expect(next.endsAt).toBe(T + 2 + PIN_QUESTION_MS);
    expect(next.nextAt).toBe(next.endsAt);
  });

  it("hält den Zustand nach einem Reload und zeigt nur die eigene Fahne", () => {
    const first = room();
    const set = setPinRoom(first, guest.id, { lat: 48, lon: 9 }, T + 100);
    const replay = publicRoom(set, "play", T + 200, guest.id);
    expect(replay.woliegtwas?.ownPin).toEqual({ lat: 48, lon: 9 });
    expect(replay.woliegtwas?.submitted).toBe(true);
    expect(replay.woliegtwas?.submittedCount).toBe(1);
    expect(replay.woliegtwas?.answer).toBeUndefined();
    expect(JSON.stringify(replay)).not.toContain("answer");
  });

  it("macht die Auflösung nicht überspringbar", () => {
    let next = room();
    next = setPinRoom(next, host.id, { lat: 0, lon: 0 }, T + 100);
    next = advancePinRoom(next, next.endsAt);
    expect(next.phase).toBe("aufloesung");
    expect(next.revealEndsAt).toBe(next.endsAt + PIN_REVEAL_MS);
    expect(() => nextPinPlace(next, host.id, next.revealEndsAt! - 1)).toThrow(
      /noch nicht vorbei/,
    );
    const after = nextPinPlace(next, host.id, next.revealEndsAt!);
    expect(after.phase).toBe("frage");
    expect(after.index).toBe(1);
  });

  it("liefert am Handy keine Lösung, keinen Namen und keine fremde Fahne", () => {
    let next = room();
    const place = next.places[0];
    next = setPinRoom(next, host.id, { lat: place.lat, lon: place.lon }, T + 100);
    next = setPinRoom(next, guest.id, { lat: place.lat + 1, lon: place.lon + 1 }, T + 101);
    next = advancePinRoom(next, next.endsAt);
    const payload = JSON.stringify(publicRoom(next, "play", next.revealEndsAt!, guest.id));
    expect(payload).not.toContain(place.name);
    expect(payload).not.toContain(place.resolution);
    expect(payload).not.toContain(place.questionImage);
    expect(payload).not.toContain(String(place.lat));
    expect(payload).not.toContain(String(place.lon));
    expect(payload).not.toContain('"answer"');
  });

  it("zeigt am TV die Antwort und alle Fahnen erst in der Auflösung", () => {
    let next = room();
    const place = next.places[0];
    next = setPinRoom(next, host.id, { lat: place.lat, lon: place.lon }, T + 100);
    next = setPinRoom(next, guest.id, { lat: place.lat + 2, lon: place.lon + 3 }, T + 101);
    const before = publicRoom(next, "tv", T + 500);
    expect(before.woliegtwas?.answer).toBeNull();
    expect(before.woliegtwas?.submittedCount).toBe(2);
    next = advancePinRoom(next, next.endsAt);
    const after = publicRoom(next, "tv", next.revealEndsAt!);
    expect(after.woliegtwas?.answer?.place.name).toBe(place.name);
    expect(after.woliegtwas?.answer?.rows).toHaveLength(2);
    expect(after.woliegtwas?.answer?.rows[0].pin).toBeTruthy();
  });

  it("bucht den Goldring genau einmal pro Person in einer Partie", () => {
    let next = room();
    const place = next.places[0];
    const radius = goldRadiusKm(place.bucket);
    // Ein Punkt innerhalb des Goldrings, aber nicht exakt auf der Lösung.
    const pin = { lat: place.lat + radius / 111 / 2, lon: place.lon };
    next = setPinRoom(next, host.id, pin, T + 100);
    const far = Math.max(-80, Math.min(80, place.lat > 0 ? place.lat - 40 : place.lat + 40));
    next = setPinRoom(next, guest.id, { lat: far, lon: place.lon }, T + 101);
    next = advancePinRoom(next, next.endsAt);
    expect(next.coins[host.id]).toBe(2);
    expect(next.lastResult?.goldNames).toContain(host.name);
    next = nextPinPlace(next, host.id, next.revealEndsAt!);
    const second = next.places[1];
    next = setPinRoom(next, host.id, { lat: second.lat, lon: second.lon }, T + 200);
    next = advancePinRoom(next, next.endsAt);
    expect(next.coins[host.id]).toBe(2);
  });

  it("wertet nur der Server die Zeit und die Reihenfolge", () => {
    let next = room();
    expect(() => setPinRoom(next, host.id, { lat: 1, lon: 1 }, next.endsAt)).toThrow(/Zeit/);
    expect(() => setPinRoom(next, "p:fremd", { lat: 1, lon: 1 }, T + 100)).toThrow(/nicht in dieser Runde/);
    next = setPinRoom(next, host.id, { lat: 1, lon: 1 }, T + 100);
    expect(() => setPinRoom(next, host.id, { lat: 2, lon: 2 }, T + 101)).toThrow(/schon gesetzt/);
  });

  it("beendet nach dem letzten Ort mit Ergebnis", () => {
    let next = room();
    for (let index = 0; index < next.places.length; index += 1) {
      next = advancePinRoom(next, next.endsAt);
      next = nextPinPlace(next, host.id, next.revealEndsAt!);
    }
    expect(next.phase).toBe("ergebnis");
    expect(next.finished).toBe(true);
  });
});
