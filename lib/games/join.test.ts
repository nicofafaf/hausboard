import { describe, expect, it } from "vitest";
import { createRoom, joinRoom } from "./engine";
import { resolveJoinCode } from "./join";
import type { Room } from "./types";

const T = 1_800_000_000_000;
const HOST = { id: "p:anna", name: "Anna", guest: false };
const GUEST = { id: "p:bert", name: "Bert", guest: false };

function lobby(maxPlayers = 4): Room {
  return createRoom("familieparty", HOST, "1234", T, { maxPlayers });
}

describe("Beitritt per Code", () => {
  it("zeigt ohne Eingabe das Formular", () => {
    expect(resolveJoinCode("", null, HOST.id)).toEqual({ kind: "form" });
  });

  it("meldet einen zu kurzen Code", () => {
    expect(resolveJoinCode("12", null, HOST.id)).toEqual({ kind: "incomplete" });
  });

  it("meldet einen unbekannten vierstelligen Code", () => {
    expect(resolveJoinCode("9999", null, HOST.id)).toEqual({ kind: "unknown" });
  });

  it("führt in eine offene Lobby", () => {
    expect(resolveJoinCode("1234", lobby(), HOST.id)).toEqual({
      kind: "redirect",
      href: "/spiele/familieparty/1234",
    });
  });

  it("lässt eine bereits eingetragene Person auch in eine laufende Runde", () => {
    const room = lobby();
    room.phase = "wurf";
    expect(resolveJoinCode("1234", room, HOST.id)).toEqual({
      kind: "redirect",
      href: "/spiele/familieparty/1234",
    });
  });

  it("sagt bei einer vollen Lobby, dass sie voll ist", () => {
    const room = joinRoom(lobby(2), GUEST, T + 1);
    expect(resolveJoinCode("1234", room, "p:cleo")).toEqual({ kind: "full" });
  });

  it("sagt bei einer laufenden Runde, dass sie läuft", () => {
    const room = lobby();
    room.phase = "wurf";
    expect(resolveJoinCode("1234", room, "p:cleo")).toEqual({ kind: "running" });
  });

  it("sagt nach dem Ergebnis, dass die Runde vorbei ist", () => {
    const room = lobby();
    room.phase = "ergebnis";
    room.finished = true;
    expect(resolveJoinCode("1234", room, "p:cleo")).toEqual({ kind: "finished" });
  });
});
