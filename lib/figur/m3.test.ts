import { describe, expect, it } from "vitest";
import { isAvatarSeed, parseAvatarSeed } from "../avatar";
import { createRoom, joinRoom, setPlayerFigur } from "../games/engine";
import { GRUNDGESICHTER, parseFigur, serialisiereFigur, standardFigur, zuAltemSeed, zuAltenStyles } from "./index";

describe("W3 M3 – Speicherung und Editor-Grundlagen", () => {
  it("schreibt die Figur als JSON mit Versionsfeld und liest sie verlustfrei zurück", () => {
    const figur = GRUNDGESICHTER[4]!.werte;
    const json = serialisiereFigur(figur);
    expect(JSON.parse(json).v).toBe(1);
    expect(parseFigur(json)).toEqual(figur);
    expect(json).not.toMatch(/data:image|base64|\.jpg|\.png/i);
  });

  it("hält alte Anzeigen stimmig (Seed und 3D-Teile aus W3-Werten)", () => {
    const figur = GRUNDGESICHTER[6]!.werte;
    const seed = zuAltemSeed(figur);
    expect(isAvatarSeed(seed)).toBe(true);
    const alt = parseAvatarSeed(seed);
    expect(alt).toBeTruthy();
    const styles = zuAltenStyles(figur);
    expect(styles.body).toBeTruthy();
    expect(styles.hair).toMatch(/^hair_/);
    expect(styles.beard).toBe("beard_none");
    // Standardfigur ergibt einen gültigen alten Seed.
    expect(isAvatarSeed(zuAltemSeed(standardFigur()))).toBe(true);
  });

  it("speichert Figuren von Gästen und Familien im Spieler des Raums", () => {
    const json = serialisiereFigur(GRUNDGESICHTER[1]!.werte);
    const room = createRoom("quiz", { id: "p:nico", name: "Nico", guest: false, figurJson: json }, "4242", 1000);
    expect(room.players[0]?.figurJson).toBe(json);

    const mitGast = joinRoom(room, { id: "g:gast", name: "Gast", guest: true, figurJson: json }, 1100);
    expect(mitGast.players.find((p) => p.id === "g:gast")?.figurJson).toBe(json);

    const geaendert = setPlayerFigur(mitGast, "g:gast", serialisiereFigur(GRUNDGESICHTER[2]!.werte));
    expect(geaendert.players.find((p) => p.id === "g:gast")?.figurJson).toBe(serialisiereFigur(GRUNDGESICHTER[2]!.werte));
    expect(geaendert.players.find((p) => p.id === "p:nico")?.figurJson).toBe(json);

    const geleert = setPlayerFigur(geaendert, "g:gast", null);
    expect(geleert.players.find((p) => p.id === "g:gast")?.figurJson).toBeNull();
    // Unbekannter Spieler ändert nichts.
    expect(setPlayerFigur(geaendert, "g:fehlt", json)).toBe(geaendert);
  });
});
