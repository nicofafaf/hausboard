import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AvatarFigure from "../components/avatar/AvatarFigure";
import AvatarPortrait from "../components/avatar/AvatarPortrait";
import {
  AVATAR_FIELDS,
  DEFAULT_AVATAR,
  GUEST_STEP_FIELDS,
  avatarSteps,
  canEditAvatar,
  describeAvatar,
  encodeAvatar,
  isAvatarSeed,
  parseAvatarSeed,
  randomAvatar,
  type Avatar,
} from "./avatar";
import { createRoom, joinRoom, setPlayerAvatar } from "./games/engine";

const sample: Avatar = {
  ...DEFAULT_AVATAR,
  face: 2,
  eyes: 0,
  hair: 0,
  hairColor: 1,
  shirt: 0,
  glasses: 1,
  beard: 3,
  hat: 1,
  pattern: 1,
  height: 2,
};

describe("Figur als Seed", () => {
  it("gleicher Seed ergibt wieder dieselbe Figur", () => {
    const seed = encodeAvatar(sample);
    expect(encodeAvatar(parseAvatarSeed(seed))).toBe(seed);
    expect(parseAvatarSeed(seed)).toEqual(sample);
  });

  it("jede Auswahl überlebt den Weg durch den Seed", () => {
    for (const field of AVATAR_FIELDS) {
      for (let index = 0; index < field.options.length; index += 1) {
        const avatar = { ...DEFAULT_AVATAR, [field.id]: index } as Avatar;
        const back = parseAvatarSeed(encodeAvatar(avatar));
        expect(back[field.id]).toBe(index);
      }
    }
  });

  it("ist kompakt: ein Zeichen je Feld plus Format-Version", () => {
    const seed = encodeAvatar(sample);
    expect(seed).toHaveLength(AVATAR_FIELDS.length + 1);
    expect(isAvatarSeed(seed)).toBe(true);
  });

  it("erkennt kaputte Seeds und fällt auf die Standardfigur zurück", () => {
    const kaputt = [
      null,
      undefined,
      "",
      "kaputt",
      "a123",
      "b" + "0".repeat(AVATAR_FIELDS.length),
      "a" + "0".repeat(AVATAR_FIELDS.length - 1),
      "a" + "-".repeat(AVATAR_FIELDS.length),
    ];
    for (const value of kaputt) {
      expect(isAvatarSeed(value)).toBe(false);
      expect(parseAvatarSeed(value)).toEqual(DEFAULT_AVATAR);
    }
  });

  it("Werte außerhalb der Auswahl landen auf dem Standard, nicht auf einem Fehler", () => {
    const zuGross = "a" + "9".repeat(AVATAR_FIELDS.length);
    expect(isAvatarSeed(zuGross)).toBe(true);
    expect(parseAvatarSeed(zuGross)).toEqual(DEFAULT_AVATAR);
  });

  it("Zufall bleibt im gültigen Bereich", () => {
    for (let i = 0; i < 50; i += 1) {
      const seed = encodeAvatar(randomAvatar());
      expect(isAvatarSeed(seed)).toBe(true);
      const parsed = parseAvatarSeed(seed);
      for (const field of AVATAR_FIELDS) {
        expect(parsed[field.id]).toBeGreaterThanOrEqual(0);
        expect(parsed[field.id]).toBeLessThan(field.options.length);
      }
    }
  });
});

describe("Zeichnung aus dem Seed", () => {
  it("zeichnet zweimal dasselbe Porträt", () => {
    const seed = encodeAvatar(sample);
    const a = renderToStaticMarkup(createElement(AvatarPortrait, { seed }));
    const b = renderToStaticMarkup(createElement(AvatarPortrait, { seed }));
    expect(a).toBe(b);
  });

  it("unterschiedliche Seeds ergeben unterschiedliche Figuren", () => {
    const a = renderToStaticMarkup(
      createElement(AvatarPortrait, { seed: encodeAvatar({ ...DEFAULT_AVATAR, shirt: 0 }) }),
    );
    const b = renderToStaticMarkup(
      createElement(AvatarPortrait, { seed: encodeAvatar({ ...DEFAULT_AVATAR, shirt: 4 }) }),
    );
    expect(a).not.toBe(b);
  });

  it("die Ganzkörperform kommt aus denselben Werten", () => {
    const seed = encodeAvatar(sample);
    const figure = renderToStaticMarkup(createElement(AvatarFigure, { seed }));
    expect(figure).toContain("<svg");
    // Körpergröße skaliert die Figur, nicht ihr Aussehen.
    const klein = renderToStaticMarkup(
      createElement(AvatarFigure, { seed: encodeAvatar({ ...sample, height: 0 }) }),
    );
    expect(klein).not.toBe(figure);
  });

  it("ein kaputter Seed zeichnet trotzdem eine Figur", () => {
    const kaputt = renderToStaticMarkup(createElement(AvatarPortrait, { seed: "quatsch" }));
    const standard = renderToStaticMarkup(
      createElement(AvatarPortrait, { seed: encodeAvatar(DEFAULT_AVATAR) }),
    );
    expect(kaputt).toBe(standard);
  });
});

describe("Beschreibung für die Vorlesehilfe", () => {
  it("nennt Augen, Haare und Shirt", () => {
    const text = describeAvatar({
      ...DEFAULT_AVATAR,
      eyes: 0,
      hair: 0,
      hairColor: 1,
      shirt: 0,
    });
    expect(text).toContain("Figur:");
    expect(text).toContain("runde Augen");
    expect(text).toContain("kurze braune Haare");
    expect(text).toContain("blaues Shirt");
  });

  it("sagt Glatze statt Haarfarbe und ergänzt Extras", () => {
    const text = describeAvatar({ ...DEFAULT_AVATAR, hair: 5, glasses: 1, hat: 1 });
    expect(text).toContain("Glatze");
    expect(text).toContain("runde Brille");
    expect(text).toContain("mit Kappe");
  });
});

describe("Schritte und Rechte", () => {
  it("der Editor hat einen Schritt je Feld", () => {
    const steps = avatarSteps(false);
    expect(steps).toHaveLength(AVATAR_FIELDS.length);
    expect(steps.map((step) => step.id)).toEqual(AVATAR_FIELDS.map((field) => field.id));
    for (const step of steps) {
      expect(step.options.length).toBeGreaterThan(0);
      expect(step.question.length).toBeGreaterThan(0);
    }
  });

  it("die Gäste-Schnellversion hat vier Schritte", () => {
    const steps = avatarSteps(true);
    expect(steps).toHaveLength(4);
    expect(steps.map((step) => step.id)).toEqual([...GUEST_STEP_FIELDS]);
  });

  it("nur die eigene Figur, Admin darf alle", () => {
    expect(canEditAvatar({ personId: "nico", role: "FAMILY" }, "nico")).toBe(true);
    expect(canEditAvatar({ personId: "nico", role: "FAMILY" }, "selina")).toBe(false);
    expect(canEditAvatar({ personId: "nico", role: "ADMIN" }, "selina")).toBe(true);
    expect(canEditAvatar(null, "selina")).toBe(false);
  });
});

describe("Gastfigur gilt nur für den Abend", () => {
  it("hängt am Spieler im Raum, nicht an einer Person", () => {
    const seed = encodeAvatar(sample);
    const host = { id: "p:nico", name: "Nico", guest: false };
    let room = createRoom("rallye", host, "4711", 1_000);
    room = joinRoom(room, { id: "g:gast1", name: "Gast", guest: true, avatarSeed: seed }, 2_000);

    const guest = room.players.find((player) => player.id === "g:gast1");
    expect(guest?.avatarSeed).toBe(seed);

    const cleared = setPlayerAvatar(room, "g:gast1", null);
    expect(cleared.players.find((player) => player.id === "g:gast1")?.avatarSeed).toBeNull();
    // Der Raum bleibt sonst unverändert – Figuren sind reine Anzeige.
    expect(cleared.phase).toBe(room.phase);
    expect(cleared.players.map((player) => player.id)).toEqual(
      room.players.map((player) => player.id),
    );
  });
});

describe("Familien-Figur zieht in den Spielraum", () => {
  it("trägt den Seed beim Wiedereinstieg nach", () => {
    const seed = encodeAvatar(sample);
    const host = { id: "p:nico", name: "Nico", guest: false, avatarSeed: null };
    let room = createRoom("rallye", host, "4712", 1_000);
    room = joinRoom(room, { id: "p:selina", name: "Selina", guest: false }, 2_000);
    expect(room.players.find((player) => player.id === "p:selina")?.avatarSeed).toBeNull();

    // Selina baut ihre Figur und kommt zurück – der Platz zieht mit.
    room = joinRoom(room, { id: "p:selina", name: "Selina", guest: false, avatarSeed: seed }, 3_000);
    expect(room.players.find((player) => player.id === "p:selina")?.avatarSeed).toBe(seed);
    expect(room.players).toHaveLength(2);
  });

  it("überschreibt eine vorhandene Figur nicht mit null", () => {
    const seed = encodeAvatar(sample);
    const host = { id: "p:nico", name: "Nico", guest: false, avatarSeed: seed };
    const room = createRoom("rallye", host, "4713", 1_000);
    const again = joinRoom(room, { id: "p:nico", name: "Nico", guest: false, avatarSeed: null }, 2_000);
    expect(again.players[0]?.avatarSeed).toBe(seed);
  });
});
