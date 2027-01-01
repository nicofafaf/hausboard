import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, setPlayerFigur, setPlayerStyles } from "./engine";
import { defaultStyles, resolveStyles } from "../characters/assets";

const host = { id: "p:nico", name: "Nico", guest: false, avatarSeed: null };
const styles = {
  body: "body_female",
  hair: "hair_long",
  beard: "beard_none",
  brows: "brows_female",
};

describe("3D-Teile am Spieler", () => {
  it("nimmt die Teile der gastgebenden Person mit in den Raum", () => {
    const room = createRoom("woliegtwas", { ...host, avatarStyles: styles }, "5001", 1_000);
    expect(room.players[0]?.avatarStyles).toEqual(styles);
  });

  it("speichert die Teile einer Gästin beim Beitreten", () => {
    const room = joinRoom(
      createRoom("woliegtwas", host, "5002", 1_000),
      { id: "g:gast", name: "Gast", guest: true, avatarSeed: null, avatarStyles: styles },
      2_000,
    );
    expect(room.players.find((player) => player.id === "g:gast")?.avatarStyles).toEqual(styles);
  });

  it("setzt und verwirft die Teile, ohne die Runde anzutasten", () => {
    const start = createRoom("quiz", host, "5003", 1_000);
    const withStyles = setPlayerStyles(start, "p:nico", styles);
    expect(withStyles.players[0]?.avatarStyles).toEqual(styles);
    expect(withStyles.phase).toBe(start.phase);
    const cleared = setPlayerStyles(withStyles, "p:nico", null);
    expect(cleared.players[0]?.avatarStyles).toBeNull();
    // Ein unbekannter Spieler ändert nichts.
    expect(setPlayerStyles(start, "p:selina", styles)).toBe(start);
  });

  it("überlebt den Weg durch die Vorgaben: gespeicherte Teile bleiben gültig", () => {
    const resolved = resolveStyles(styles, null);
    expect(resolved).toEqual(styles);
    expect(resolveStyles(null, null)).toEqual(defaultStyles(null));
  });
});
