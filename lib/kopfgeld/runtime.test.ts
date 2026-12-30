import { beforeEach, describe, expect, it } from "vitest";
import {
  applyKopfgeldAction,
  closeKopfgeldRoom,
  getKopfgeldRoom,
  getKopfgeldSicht,
  joinKopfgeldPlayer,
  openTvKopfgeldRoom,
  resetKopfgeldRuntimeForTests,
  setKopfgeldRoomForTests,
} from "./runtime";

const TV = { art: "tv" as const, tvId: "tv:test" };

describe("KOPFGELD Laufzeit", () => {
  beforeEach(() => resetKopfgeldRuntimeForTests());

  it("öffnet einen Raum je TV und schließt den alten beim Neustart", () => {
    const first = openTvKopfgeldRoom("tv:test", "1234");
    expect(first.code).toBe("1234");
    expect(getKopfgeldRoom("1234")?.status).toBe("LOBBY");
    const second = openTvKopfgeldRoom("tv:test", "5678");
    expect(second.code).toBe("5678");
    expect(getKopfgeldRoom("1234")).toBeNull();
    expect(getKopfgeldRoom("5678")?.code).toBe("5678");
    closeKopfgeldRoom("5678");
    expect(getKopfgeldRoom("5678")).toBeNull();
  });

  it("nimmt Spieler nur in der Lobby auf, höchstens sechs, und lässt sie vor dem Start gehen", () => {
    openTvKopfgeldRoom("tv:test", "1111");
    for (let i = 0; i < 6; i += 1) {
      const res = joinKopfgeldPlayer("1111", { id: `p:${i}`, name: `Person ${i}`, istGast: false });
      expect(res.ok).toBe(true);
    }
    const voll = joinKopfgeldPlayer("1111", { id: "p:7", name: "Zu viel", istGast: true });
    expect(voll.ok).toBe(false);
    expect(voll.grund).toBe("VOLL");
    const nochmal = joinKopfgeldPlayer("1111", { id: "p:0", name: "Person 0", istGast: false });
    expect(nochmal.ok).toBe(true);
    expect(getKopfgeldRoom("1111")?.spieler).toHaveLength(6);
  });

  it("startet am TV und nimmt danach nur noch bekannte Spieler an", () => {
    openTvKopfgeldRoom("tv:test", "2222");
    joinKopfgeldPlayer("2222", { id: "p:1", name: "Anna", istGast: false });
    joinKopfgeldPlayer("2222", { id: "p:2", name: "Bert", istGast: false });
    const start = applyKopfgeldAction("2222", TV, { type: "START" });
    expect(start.ok).toBe(true);
    expect(getKopfgeldRoom("2222")?.status).toBe("RUNNING");
    const fremd = joinKopfgeldPlayer("2222", { id: "p:3", name: "Fremd", istGast: true });
    expect(fremd.ok).toBe(false);
    expect(fremd.grund).toBe("LAEUFT");
    const bekannt = joinKopfgeldPlayer("2222", { id: "p:1", name: "Anna", istGast: false });
    expect(bekannt.ok).toBe(true);
    expect(getKopfgeldRoom("2222")?.spieler).toHaveLength(2);
  });

  it("hält den Sitz durch Abrufe der Handsicht verbunden", () => {
    const t0 = 1_700_000_000_000;
    openTvKopfgeldRoom("tv:test", "5555", t0);
    joinKopfgeldPlayer("5555", { id: "p:1", name: "Anna", istGast: false }, t0);
    joinKopfgeldPlayer("5555", { id: "p:2", name: "Bert", istGast: false }, t0);
    applyKopfgeldAction("5555", TV, { type: "START" }, t0 + 10);
    const room = getKopfgeldRoom("5555", t0 + 20)!;
    for (const s of room.spieler) s.letzteAktionAm = t0 - 60_000;
    const tvVorher = getKopfgeldSicht("5555", null, t0 + 20)!;
    expect(tvVorher.spieler.find((s) => s.id === "p:1")?.verbunden).toBe(false);
    expect(tvVorher.spieler.find((s) => s.id === "p:2")?.verbunden).toBe(false);
    expect(getKopfgeldSicht("5555", "p:1", t0 + 20)?.art).toBe("hand");
    const tvNachher = getKopfgeldSicht("5555", null, t0 + 20)!;
    expect(tvNachher.spieler.find((s) => s.id === "p:1")?.verbunden).toBe(true);
    expect(tvNachher.spieler.find((s) => s.id === "p:2")?.verbunden).toBe(false);
  });

  it("trennt TV- und Handsicht: keine fremden Hände, Missionen oder privaten Werte", () => {
    openTvKopfgeldRoom("tv:test", "3333");
    joinKopfgeldPlayer("3333", { id: "p:1", name: "Anna", istGast: false });
    joinKopfgeldPlayer("3333", { id: "p:2", name: "Bert", istGast: false });
    applyKopfgeldAction("3333", TV, { type: "START" });
    // Hände gezielt füllen, damit die Sichtprüfung nicht von Zufall abhängt.
    const basis = JSON.parse(JSON.stringify(getKopfgeldRoom("3333"))) as Parameters<typeof setKopfgeldRoomForTests>[0];
    basis.spieler[0]!.hand = ["ZOLL", "SCHILD"];
    basis.spieler[1]!.hand = ["TAUSCH", "SPIEGEL"];
    setKopfgeldRoomForTests(basis);
    const tv = getKopfgeldSicht("3333", null)!;
    const hand1 = getKopfgeldSicht("3333", "p:1")!;
    const hand2 = getKopfgeldSicht("3333", "p:2")!;
    expect(tv.art).toBe("tv");
    expect("hand" in tv).toBe(false);
    expect(hand1.art).toBe("hand");
    expect(hand2.art).toBe("hand");
    const jsonTv = JSON.stringify(tv);
    expect(jsonTv).not.toContain("missionId");
    expect(jsonTv).not.toContain("\"hand\"");
    if (hand1.art === "hand" && hand2.art === "hand") {
      expect(hand1.me.id).toBe("p:1");
      expect(hand2.me.id).toBe("p:2");
      expect(hand1.me.hand).toEqual(["ZOLL", "SCHILD"]);
      expect(hand2.me.hand).toEqual(["TAUSCH", "SPIEGEL"]);
      expect(JSON.stringify(hand1)).not.toContain("TAUSCH");
      expect(JSON.stringify(tv)).not.toContain("ZOLL");
      expect(JSON.stringify(hand1)).not.toContain(hand2.me.missionId);
    }
    // Ein fremdes Gerät bekommt keine Handsicht.
    expect(getKopfgeldSicht("3333", "p:fremd")?.art).toBe("tv");
  });

  it("fester Prüf-Seed (KOPFGELD_SEED) macht einen neuen Raum wiederholbar", () => {
    const T0 = 1_700_000_000_000;
    const lauf = (): number => {
      resetKopfgeldRuntimeForTests();
      openTvKopfgeldRoom("tv:test", "7777", T0);
      joinKopfgeldPlayer("7777", { id: "p:1", name: "Anna", istGast: false }, T0);
      joinKopfgeldPlayer("7777", { id: "p:2", name: "Bert", istGast: false }, T0);
      applyKopfgeldAction("7777", TV, { type: "SET_SETTINGS", length: "blitz", edition: "trink" }, T0);
      applyKopfgeldAction("7777", TV, { type: "START" }, T0);
      const roll = applyKopfgeldAction("7777", { art: "hand", spielerId: "p:1" }, { type: "ROLL" }, T0 + 300);
      expect(roll.ok).toBe(true);
      return roll.raum.zug?.wurf?.wert ?? 0;
    };
    process.env.KOPFGELD_SEED = "3557";
    try {
      const erster = lauf();
      const zweiter = lauf();
      expect(erster).toBe(zweiter);
      expect(erster).toBeGreaterThanOrEqual(1);
      expect(erster).toBeLessThanOrEqual(6);
    } finally {
      delete process.env.KOPFGELD_SEED;
      resetKopfgeldRuntimeForTests();
    }
  });

  it("weist fremde Aktionen ab und liefert bei unbekanntem Code 404", () => {
    openTvKopfgeldRoom("tv:test", "4444");
    joinKopfgeldPlayer("4444", { id: "p:1", name: "Anna", istGast: false });
    joinKopfgeldPlayer("4444", { id: "p:2", name: "Bert", istGast: false });
    const fremd = applyKopfgeldAction("4444", { art: "hand", spielerId: "p:3" }, { type: "START" });
    expect(fremd.ok).toBe(false);
    const handStart = applyKopfgeldAction("4444", { art: "hand", spielerId: "p:1" }, { type: "START" });
    expect(handStart.ok).toBe(false);
    const tvStart = applyKopfgeldAction("4444", TV, { type: "START" });
    expect(tvStart.ok).toBe(true);
    expect(tvStart.sicht?.status).toBe("RUNNING");
    const fehlt = applyKopfgeldAction("9999", TV, { type: "START" });
    expect(fehlt.code).toBe(404);
    expect(getKopfgeldSicht("9999", null)).toBeNull();
  });
});
