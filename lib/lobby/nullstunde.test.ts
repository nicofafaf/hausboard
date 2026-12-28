import { beforeEach, describe, expect, it } from "vitest";
import type { Viewer } from "@/lib/access";
import { resetConnectStoreForTests } from "@/lib/connect/store";
import { redeemConnectCode } from "@/lib/connect/server";
import {
  applyNullstundeAction,
  getNullstundeRoom,
  getNullstundeSicht,
  resetNullstundeRuntimeForTests,
} from "@/lib/nullstunde/runtime";
import { NULLSTUNDE_DOSSIER_MS } from "@/lib/nullstunde/types";
import { closeLobby, currentLobby, openLobby } from "./service";

function gast(sessionId: string): Viewer {
  return { kind: "guest", role: "GUEST", expiresAt: Date.now() + 600_000, sessionId };
}

describe("NULLSTUNDE in der einen Lobby", () => {
  beforeEach(() => {
    resetConnectStoreForTests();
    resetNullstundeRuntimeForTests();
  });

  it("öffnet die Lobby am TV mit Code, Geräten und Nullstunde-Sicht", async () => {
    const lobby = openLobby("tv:test", "nullstunde");
    expect(lobby.kind).toBe("nullstunde");
    expect(lobby.code).toMatch(/^\d{4}$/);
    expect(lobby.target).toBe(`/nullstunde/${lobby.code}`);
    expect(lobby.nullstunde?.art).toBe("tv");
    expect(lobby.nullstunde?.status).toBe("LOBBY");
    expect(currentLobby("tv:test")?.code).toBe(lobby.code);
    expect(getNullstundeRoom(lobby.code)?.status).toBe("LOBBY");

    const first = await redeemConnectCode({
      viewer: gast("g1"),
      rawCode: lobby.code,
      guestName: "Anna",
      now: Date.now(),
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.kind).toBe("nullstunde");
      expect(first.target).toBe(`/nullstunde/${lobby.code}`);
      expect(first.role).toBe("spieler");
    }
    const second = await redeemConnectCode({
      viewer: gast("g2"),
      rawCode: lobby.code,
      guestName: "Bert",
      now: Date.now(),
    });
    expect(second.ok).toBe(true);

    expect(getNullstundeRoom(lobby.code)?.spieler.map((s) => s.name)).toEqual(["Anna", "Bert"]);
    const view = currentLobby("tv:test");
    expect(view?.devices.map((d) => d.name).sort()).toEqual(["Anna", "Bert"]);
    expect(view?.nullstunde?.spieler).toHaveLength(2);
  });

  it("sagt bei voller Lobby und laufender Runde einen klaren Grund", async () => {
    const lobby = openLobby("tv:test", "nullstunde");
    for (let i = 0; i < 8; i += 1) {
      const res = await redeemConnectCode({
        viewer: gast(`g${i}`),
        rawCode: lobby.code,
        guestName: `Gast ${i}`,
        now: Date.now(),
      });
      expect(res.ok).toBe(true);
    }
    const voll = await redeemConnectCode({
      viewer: gast("g9"),
      rawCode: lobby.code,
      guestName: "Zu viel",
      now: Date.now(),
    });
    expect(voll).toMatchObject({ ok: false, status: 409, reason: "full" });

    const room = getNullstundeRoom(lobby.code)!;
    const start = applyNullstundeAction(lobby.code, { art: "tv", tvId: room.tvId }, { type: "START" });
    expect(start.ok).toBe(true);
    const laeuft = await redeemConnectCode({
      viewer: gast("g10"),
      rawCode: lobby.code,
      guestName: "Zuspät",
      now: Date.now(),
    });
    expect(laeuft).toMatchObject({ ok: false, status: 409, reason: "running" });
  });

  it("startet mit 4 Spielern, genau ein Saboteur, drei Loyalisten, und die Lobby zeigt die TV-Sicht", async () => {
    const lobby = openLobby("tv:test", "nullstunde");
    for (let i = 0; i < 4; i += 1) {
      const res = await redeemConnectCode({
        viewer: gast(`g${i}`),
        rawCode: lobby.code,
        guestName: `Gast ${i}`,
        now: Date.now(),
      });
      expect(res.ok).toBe(true);
    }
    const room = getNullstundeRoom(lobby.code)!;
    const start = applyNullstundeAction(lobby.code, { art: "tv", tvId: room.tvId }, { type: "START" });
    expect(start.ok).toBe(true);
    const view = currentLobby("tv:test");
    expect(view?.nullstunde?.status).toBe("RUNNING");
    expect(view?.nullstunde?.phase).toBe("DOSSIER_DEAL");
    expect(view?.nullstunde?.protokoll).toBeNull();
    const json = JSON.stringify(view?.nullstunde);
    expect(json).not.toContain("SABOTEUR");
    expect(json).not.toContain("LOYALIST");
    const nachher = getNullstundeRoom(lobby.code)!;
    expect(nachher.spieler.filter((s) => s.rolle === "SABOTEUR")).toHaveLength(1);
    expect(nachher.spieler.filter((s) => s.rolle === "LOYALIST")).toHaveLength(3);
  });

  it("schließt Raum und Code gemeinsam und beendet die Sitzung", async () => {
    const lobby = openLobby("tv:test", "nullstunde");
    const gebunden = await redeemConnectCode({
      viewer: gast("g1"),
      rawCode: lobby.code,
      guestName: "Anna",
      now: Date.now(),
    });
    expect(gebunden.ok).toBe(true);
    expect(closeLobby("tv:test", lobby.code)).toBe(true);
    expect(currentLobby("tv:test")).toBeNull();
    expect(getNullstundeRoom(lobby.code)).toBeNull();
    expect(getNullstundeSicht(lobby.code, null)).toBeNull();
    const danach = await redeemConnectCode({
      viewer: gast("g2"),
      rawCode: lobby.code,
      now: Date.now(),
    });
    expect(danach.ok).toBe(false);
    if (!danach.ok) expect(["ended", "expired"]).toContain(danach.reason);
  });

  it("Trennen vor dem Start entfernt den Spieler aus der Lobby", async () => {
    const lobby = openLobby("tv:test", "nullstunde");
    await redeemConnectCode({ viewer: gast("g1"), rawCode: lobby.code, guestName: "Anna", now: Date.now() });
    await redeemConnectCode({ viewer: gast("g2"), rawCode: lobby.code, guestName: "Bert", now: Date.now() });
    const { controlLobby } = await import("./service");
    const view = currentLobby("tv:test")!;
    const geraet = view.devices.find((d) => d.name === "Bert")!;
    const res = controlLobby({ tvId: "tv:test", code: lobby.code, action: "kick", device: geraet.id });
    expect(res.ok).toBe(true);
    expect(getNullstundeRoom(lobby.code)?.spieler.map((s) => s.name)).toEqual(["Anna"]);
    expect(NULLSTUNDE_DOSSIER_MS).toBe(10_000);
  });
});
