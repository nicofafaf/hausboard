import { beforeEach, describe, expect, it } from "vitest";
import {
  applyNullstundeAction,
  closeNullstundeRoom,
  getNullstundeRoom,
  getNullstundeSicht,
  joinNullstundePlayer,
  leaveNullstundePlayer,
  listNullstundeRooms,
  openTvNullstundeRoom,
  resetNullstundeRuntimeForTests,
  subscribeNullstunde,
  type NullstundeBeitrittErgebnis,
} from "./runtime";
import { NULLSTUNDE_DOSSIER_MS } from "./types";

const TV = "tv:test";

function starteUeberRuntime(anzahl = 4, now = 1_000_000): string {
  const room = openTvNullstundeRoom(TV, "4711", now);
  for (let i = 0; i < anzahl; i += 1) {
    const beitritt: NullstundeBeitrittErgebnis = joinNullstundePlayer(
      room.code,
      { id: `p${i}`, name: `Spieler ${i}`, istGast: false },
      now,
    );
    expect(beitritt.ok).toBe(true);
  }
  const start = applyNullstundeAction(room.code, { art: "tv", tvId: TV }, { type: "START" }, now);
  expect(start.ok).toBe(true);
  return room.code;
}

describe("NULLSTUNDE-Laufzeit", () => {
  beforeEach(() => {
    resetNullstundeRuntimeForTests();
  });

  it("öffnet am TV einen Raum mit Code, nimmt Spieler auf und schließt alte Räume desselben TVs", () => {
    const room = openTvNullstundeRoom(TV, "1111", 1000);
    expect(room.code).toBe("1111");
    expect(room.status).toBe("LOBBY");
    expect(listNullstundeRooms().map((r) => r.code)).toEqual(["1111"]);

    const zweiter = openTvNullstundeRoom(TV, "2222", 2000);
    expect(zweiter.code).toBe("2222");
    expect(getNullstundeRoom("1111", 2000)).toBeNull();
    expect(listNullstundeRooms().map((r) => r.code)).toEqual(["2222"]);
    expect(closeNullstundeRoom("2222")).toBe(true);
    expect(listNullstundeRooms()).toHaveLength(0);
    expect(getNullstundeRoom("2222", 3000)).toBeNull();
  });

  it("vergibt einen freien Code, wenn der Wunschcode belegt ist", () => {
    openTvNullstundeRoom("tv:a", "1234", 1000);
    const zweiter = openTvNullstundeRoom("tv:b", "1234", 1000);
    expect(zweiter.code).toMatch(/^\d{4}$/);
    expect(zweiter.code).not.toBe("1234");
  });

  it("führt Beitritt, Aktion und getrennte Sichten zusammen und benachrichtigt Listener", () => {
    const code = starteUeberRuntime(4);
    let meldungen = 0;
    const abmelden = subscribeNullstunde(code, () => {
      meldungen += 1;
    });
    // Sichtabruf ist ein Lebenszeichen: danach läuft das Dossier ab.
    const tvVorher = getNullstundeSicht(code, null, 1_005_000);
    expect(tvVorher?.status).toBe("RUNNING");
    expect(tvVorher?.phase).toBe("DOSSIER_DEAL");
    const tvNachher = getNullstundeSicht(code, null, 1_000_000 + NULLSTUNDE_DOSSIER_MS);
    expect(tvNachher?.phase).toBe("TRESOR_ACTIVE");

    const claim = applyNullstundeAction(code, { art: "hand", spielerId: "p0" }, { type: "CLAIM_INPUT" }, 1_012_000);
    expect(claim.ok).toBe(true);
    expect(claim.sicht?.art).toBe("hand");
    expect(meldungen).toBeGreaterThan(0);

    // Handysicht eines anderen Spielers enthält kein Zugriffrecht, aber den Namen des Inhabers.
    const fremd = getNullstundeSicht(code, "p1", 1_012_100);
    expect(fremd?.art).toBe("hand");
    if (fremd && fremd.art === "hand") {
      expect(fremd.me.hatZugriff).toBe(false);
      expect(fremd.zugriff?.name).toBe("Spieler 0");
    }
    // Ein fremder Spieler ohne Sitz bekommt nie eine Hand-Sicht.
    const ohneSitz = getNullstundeSicht(code, "p:fremd", 1_012_200);
    expect(ohneSitz?.art).toBe("tv");
    expect(JSON.stringify(ohneSitz)).not.toContain("\"me\"");

    // Ein Listener, der sich abmeldet, bekommt nichts mehr.
    abmelden();
    const vorher = meldungen;
    applyNullstundeAction(code, { art: "hand", spielerId: "p1" }, { type: "PING" }, 1_012_300);
    expect(meldungen).toBe(vorher);
  });

  it("erzwingt bei gleichzeitiger Übernahme genau einen Gewinner", () => {
    const code = starteUeberRuntime(4, 2_000_000);
    getNullstundeSicht(code, null, 2_000_000 + NULLSTUNDE_DOSSIER_MS);
    const t = 2_000_000 + NULLSTUNDE_DOSSIER_MS + 1000;
    // Alle vier Spieler leben (Sichtabruf), dann zwei gleichzeitige Übernahmen.
    for (const id of ["p0", "p1", "p2", "p3"]) getNullstundeSicht(code, id, t);
    const a = applyNullstundeAction(code, { art: "hand", spielerId: "p0" }, { type: "CLAIM_INPUT" }, t);
    const b = applyNullstundeAction(code, { art: "hand", spielerId: "p1" }, { type: "CLAIM_INPUT" }, t);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
    expect(b.code).toBe(409);
    expect(getNullstundeRoom(code, t)?.zugriff?.spielerId).toBe("p0");
  });

  it("lässt das Handy nach Neuladen (Reconnect) wieder an dieselbe Rolle und denselben Hinweis kommen", () => {
    const code = starteUeberRuntime(4, 3_000_000);
    const vorher = getNullstundeSicht(code, "p2", 3_000_100);
    expect(vorher?.art).toBe("hand");
    if (!vorher || vorher.art !== "hand") throw new Error("Hand-Sicht fehlt");
    // Drei Minuten später: der TV und p2 melden sich weiter (Reconnect ohne Unterbrechung).
    for (const zeit of [3_100_000, 3_200_000, 3_300_000, 3_400_000]) {
      getNullstundeSicht(code, null, zeit);
      getNullstundeSicht(code, "p2", zeit + 100);
    }
    const wieder = getNullstundeSicht(code, "p2", 3_400_000);
    expect(wieder?.art).toBe("hand");
    if (wieder && wieder.art === "hand") {
      expect(wieder.me.rolle).toBe(vorher.me.rolle);
      expect(wieder.me.hinweise.map((h) => h.id)).toEqual(vorher.me.hinweise.map((h) => h.id));
      expect(wieder.me.id).toBe("p2");
    }
  });

  it("entfernt Spieler nur vor dem Start und lehnt späte Beitritte mit Grund ab", () => {
    const room = openTvNullstundeRoom(TV, "5555", 4_000_000);
    for (let i = 0; i < 3; i += 1) {
      joinNullstundePlayer(room.code, { id: `p${i}`, name: `S${i}`, istGast: false }, 4_000_000);
    }
    leaveNullstundePlayer(room.code, "p2", 4_000_100);
    expect(getNullstundeRoom(room.code, 4_000_100)?.spieler.map((s) => s.id)).toEqual(["p0", "p1"]);
    joinNullstundePlayer(room.code, { id: "p2", name: "S2", istGast: false }, 4_000_200);
    const start = applyNullstundeAction(room.code, { art: "tv", tvId: TV }, { type: "START" }, 4_000_300);
    expect(start.ok).toBe(true);
    const spaet = joinNullstundePlayer(room.code, { id: "p9", name: "Zuspät", istGast: false }, 4_000_400);
    expect(spaet.ok).toBe(false);
    expect(spaet.grund).toBe("LAEUFT");
    leaveNullstundePlayer(room.code, "p0", 4_000_500);
    expect(getNullstundeRoom(room.code, 4_000_500)?.spieler.map((s) => s.id)).toEqual(["p0", "p1", "p2"]);
  });

  it("behandelt abgelehnte Aktionen als Lebenszeichen und antwortet auf fremde Räume mit 404", () => {
    const code = starteUeberRuntime(4, 5_000_000);
    const t = 5_000_000 + NULLSTUNDE_DOSSIER_MS + 500;
    const ungueltig = applyNullstundeAction(code, { art: "hand", spielerId: "p0" }, { type: "ENTER_DIGIT", ziffer: 5 }, t);
    expect(ungueltig.ok).toBe(false);
    expect(ungueltig.code).toBe(409);
    expect(ungueltig.sicht?.art).toBe("hand");
    expect(getNullstundeRoom(code, t)?.spieler.find((s) => s.id === "p0")?.verbunden).toBe(true);
    const fehlt = applyNullstundeAction("9999", { art: "hand", spielerId: "p0" }, { type: "PING" }, t);
    expect(fehlt.code).toBe(404);
    expect(getNullstundeSicht("9999", "p0", t)).toBeNull();
  });

  it("hält alle Sichten in einer laufenden Partie geheim: TV ohne Rollen/Hinweise, Handy ohne fremde", () => {
    const code = starteUeberRuntime(8, 6_000_000);
    const room = getNullstundeRoom(code, 6_000_000)!;
    const tv = getNullstundeSicht(code, null, 6_000_100);
    const tvJson = JSON.stringify(tv);
    expect(tvJson).not.toContain("SABOTEUR");
    expect(tvJson).not.toContain("LOYALIST");
    expect(tvJson).not.toContain("textKurz");
    for (const h of room.spieler.flatMap((s) => s.hinweise)) {
      expect(tvJson).not.toContain(`"textKurz":${JSON.stringify(h.textKurz)}`);
    }
    for (const s of room.spieler) {
      const sicht = getNullstundeSicht(code, s.id, 6_000_200);
      expect(sicht?.art).toBe("hand");
      if (!sicht || sicht.art !== "hand") continue;
      const json = JSON.stringify(sicht);
      // Eigene Hinweise stehen in der Handysicht; fremde Hinweise duerfen nur
      // als exakter Textwert nicht vorkommen (ein kurzer Text kann Teilstring
      // eines eigenen laengeren Hinweistexts sein).
      expect(sicht.me.hinweise.map((h) => h.id)).toEqual(s.hinweise.map((h) => h.id));
      const eigeneTexte = new Set(s.hinweise.map((h) => h.textKurz));
      for (const andere of room.spieler) {
        if (andere.id === s.id) continue;
        for (const h of andere.hinweise) {
          if (eigeneTexte.has(h.textKurz)) continue;
          expect(json).not.toContain(`"textKurz":${JSON.stringify(h.textKurz)}`);
          expect(json).not.toContain(`"text":${JSON.stringify(h.text)}`);
        }
      }
    }
  });
});
