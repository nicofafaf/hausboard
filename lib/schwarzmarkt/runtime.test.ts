import { beforeEach, describe, expect, it } from "vitest";
import {
  applySchwarzmarktAction,
  closeSchwarzmarktRoom,
  getSchwarzmarktRoom,
  getSchwarzmarktSicht,
  joinSchwarzmarktPlayer,
  leaveSchwarzmarktPlayer,
  listSchwarzmarktRooms,
  openTvSchwarzmarktRoom,
  resetSchwarzmarktRuntimeForTests,
  schwarzmarktRoomStatus,
} from "./runtime";
import { SM_KOFFER_INSIGHT_MS, SM_KOFFER_REVEAL_MS, SM_OFFER_DECISION_MS, type SmHandSicht, type SmTvSicht } from "./types";

const TV = { art: "tv" as const, tvId: "tv:1" };
const hand = (spielerId: string) => ({ art: "hand" as const, spielerId });

function starte(now: number): string {
  const room = openTvSchwarzmarktRoom("tv:1", "4242", now);
  for (let i = 0; i < 3; i += 1) {
    const res = joinSchwarzmarktPlayer("4242", { id: `s${i}`, name: `S${i}`, istGast: false }, now);
    expect(res.ok).toBe(true);
  }
  const start = applySchwarzmarktAction("4242", TV, { type: "START" }, now);
  expect(start.ok).toBe(true);
  expect(room.code).toBe("4242");
  return "4242";
}

describe("SCHWARZMARKT-Laufzeit", () => {
  beforeEach(() => {
    resetSchwarzmarktRuntimeForTests();
  });

  it("öffnet, listet und schließt Räume", () => {
    const room = openTvSchwarzmarktRoom("tv:1", "4242", 1000);
    expect(room.status).toBe("LOBBY");
    expect(listSchwarzmarktRooms().map((r) => r.code)).toEqual(["4242"]);
    expect(schwarzmarktRoomStatus("4242")).toBe("LOBBY");
    expect(getSchwarzmarktRoom("4242", 1000)?.tvId).toBe("tv:1");
    expect(closeSchwarzmarktRoom("4242")).toBe(true);
    expect(getSchwarzmarktRoom("4242")).toBeNull();
    expect(getSchwarzmarktSicht("4242", null)).toBeNull();
  });

  it("ein neuer Raum desselben TVs ersetzt den alten", () => {
    openTvSchwarzmarktRoom("tv:1", "1111", 1000);
    openTvSchwarzmarktRoom("tv:1", "2222", 2000);
    expect(listSchwarzmarktRooms().map((r) => r.code)).toEqual(["2222"]);
  });

  it("Beitritt, Verlassen vor dem Start und volle Lobby", () => {
    openTvSchwarzmarktRoom("tv:1", "4242", 1000);
    for (let i = 0; i < 8; i += 1) {
      expect(joinSchwarzmarktPlayer("4242", { id: `s${i}`, name: `S${i}`, istGast: false }, 1000).ok).toBe(true);
    }
    expect(joinSchwarzmarktPlayer("4242", { id: "s8", name: "Voll", istGast: false }, 1000)).toMatchObject({ ok: false, grund: "VOLL" });
    leaveSchwarzmarktPlayer("4242", "s7", 1000);
    expect(getSchwarzmarktRoom("4242", 1000)?.spieler).toHaveLength(7);
    // Doppelter Beitritt derselben Person ist ein Reconnect
    expect(joinSchwarzmarktPlayer("4242", { id: "s0", name: "S0 neu", istGast: false }, 1000)).toMatchObject({ ok: true, name: "S0 neu" });
    expect(joinSchwarzmarktPlayer("9999", { id: "x", name: "X", istGast: false }, 1000)).toMatchObject({ ok: false, grund: "FEHLT" });
  });

  it("Aktion mit actionId wird nur einmal gebucht", () => {
    const now = 10_000;
    starte(now);
    const erste = applySchwarzmarktAction("4242", hand("s0"), { type: "WAEHLE_ZIEL", zielId: "s1", actionId: "x1" }, now + 100);
    expect(erste.ok).toBe(true);
    const sicht1 = erste.sicht as SmTvSicht;
    expect(sicht1.phase).toBe("OFFER_DECISION");
    const zweite = applySchwarzmarktAction("4242", hand("s0"), { type: "WAEHLE_ZIEL", zielId: "s2", actionId: "x1" }, now + 200);
    expect(zweite.ok).toBe(true);
    const room = getSchwarzmarktRoom("4242", now + 300)!;
    expect(room.zielId).toBe("s1");
    expect(room.verarbeiteteAktionen.x1).toEqual({ ok: true, fehler: null });
  });

  it("Sichten sind getrennt: TV ohne Geheimnis, Geber mit Inhalt", () => {
    const now = 50_000;
    starte(now);
    const room = getSchwarzmarktRoom("4242", now)!;
    room.koffer = "SCHARF";
    const tv = getSchwarzmarktSicht("4242", null, now + 10) as SmTvSicht;
    const geber = getSchwarzmarktSicht("4242", "s0", now + 10) as SmHandSicht;
    const fremd = getSchwarzmarktSicht("4242", "s1", now + 10) as SmHandSicht;
    expect(tv.art).toBe("tv");
    expect(JSON.stringify(tv)).not.toContain("SCHARF");
    expect(geber.me.kofferGeheim).toBe("SCHARF");
    expect("kofferGeheim" in fremd.me).toBe(false);
    expect(getSchwarzmarktSicht("4242", "s99", now + 10)).toBeNull();
  });

  it("Timer treiben die Maschine: KOFFER_INSIGHT und OFFER_DECISION laufen ab", () => {
    const now = 100_000;
    starte(now);
    // Sicht mit späterer Zeit lässt die Engine aufholen
    const nachInsight = getSchwarzmarktSicht("4242", null, now + SM_KOFFER_INSIGHT_MS + 1) as SmTvSicht;
    expect(nachInsight.phase).toBe("OFFER_DECISION");
    expect(nachInsight.zielId).toBeTruthy();
    const nachOffer = getSchwarzmarktSicht("4242", null, now + SM_KOFFER_INSIGHT_MS + SM_OFFER_DECISION_MS + 2) as SmTvSicht;
    expect(nachOffer.phase).toBe("KOFFER_REVEAL");
    expect(nachOffer.reveal).not.toBeNull();
    const nachReveal = getSchwarzmarktSicht("4242", null, now + SM_KOFFER_INSIGHT_MS + SM_OFFER_DECISION_MS + SM_KOFFER_REVEAL_MS + 3) as SmTvSicht;
    expect(nachReveal.phase).toBe("ROUND_END");
  });

  it("abgelaufene Räume verschwinden", () => {
    const now = 5_000;
    openTvSchwarzmarktRoom("tv:1", "4242", now);
    expect(getSchwarzmarktRoom("4242", now + 2 * 60 * 60 * 1000 + 1)).toBeNull();
  });
});
