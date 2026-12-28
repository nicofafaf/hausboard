import { beforeEach, describe, expect, it } from "vitest";
import type { Viewer } from "@/lib/access";
import { resetConnectStoreForTests } from "@/lib/connect/store";
import { redeemConnectCode } from "@/lib/connect/server";
import {
  applySchwarzmarktAction,
  getSchwarzmarktRoom,
  getSchwarzmarktSicht,
  resetSchwarzmarktRuntimeForTests,
} from "@/lib/schwarzmarkt/runtime";
import { SM_KOFFER_INSIGHT_MS } from "@/lib/schwarzmarkt/types";
import { closeLobby, controlLobby, currentLobby, openLobby } from "./service";

function gast(sessionId: string): Viewer {
  return { kind: "guest", role: "GUEST", expiresAt: Date.now() + 600_000, sessionId };
}

describe("SCHWARZMARKT in der einen Lobby", () => {
  beforeEach(() => {
    resetConnectStoreForTests();
    resetSchwarzmarktRuntimeForTests();
  });

  it("öffnet die Lobby am TV mit Code, Geräten und Schwarzmarkt-Sicht", async () => {
    const lobby = openLobby("tv:test", "schwarzmarkt");
    expect(lobby.kind).toBe("schwarzmarkt");
    expect(lobby.code).toMatch(/^\d{4}$/);
    expect(lobby.target).toBe(`/schwarzmarkt/${lobby.code}`);
    expect(lobby.schwarzmarkt?.art).toBe("tv");
    expect(lobby.schwarzmarkt?.status).toBe("LOBBY");
    expect(lobby.roles).toEqual(["spieler"]);
    expect(currentLobby("tv:test")?.code).toBe(lobby.code);
    expect(getSchwarzmarktRoom(lobby.code)?.status).toBe("LOBBY");

    const first = await redeemConnectCode({
      viewer: gast("g1"),
      rawCode: lobby.code,
      guestName: "Anna",
      now: Date.now(),
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.kind).toBe("schwarzmarkt");
      expect(first.target).toBe(`/schwarzmarkt/${lobby.code}`);
      expect(first.role).toBe("spieler");
    }
    const second = await redeemConnectCode({
      viewer: gast("g2"),
      rawCode: lobby.code,
      guestName: "Bert",
      now: Date.now(),
    });
    expect(second.ok).toBe(true);

    expect(getSchwarzmarktRoom(lobby.code)?.spieler.map((s) => s.name)).toEqual(["Anna", "Bert"]);
    const view = currentLobby("tv:test");
    expect(view?.devices.map((d) => d.name).sort()).toEqual(["Anna", "Bert"]);
    expect(view?.devices.every((d) => d.online)).toBe(true);
    expect(view?.schwarzmarkt?.spieler).toHaveLength(2);
  });

  it("sagt bei voller Lobby und laufendem Spiel einen klaren Grund", async () => {
    const lobby = openLobby("tv:test", "schwarzmarkt");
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

    const room = getSchwarzmarktRoom(lobby.code)!;
    const start = applySchwarzmarktAction(lobby.code, { art: "tv", tvId: room.tvId }, { type: "START" });
    expect(start.ok).toBe(true);
    const laeuft = await redeemConnectCode({
      viewer: gast("g10"),
      rawCode: lobby.code,
      guestName: "Zuspät",
      now: Date.now(),
    });
    expect(laeuft).toMatchObject({ ok: false, status: 409, reason: "running" });
  });

  it("startet mit 3 Spielern: Lobby-Sicht zeigt KOFFER_INSIGHT ohne Geheimnis", async () => {
    const lobby = openLobby("tv:test", "schwarzmarkt");
    for (let i = 0; i < 3; i += 1) {
      const res = await redeemConnectCode({
        viewer: gast(`g${i}`),
        rawCode: lobby.code,
        guestName: `Gast ${i}`,
        now: Date.now(),
      });
      expect(res.ok).toBe(true);
    }
    const room = getSchwarzmarktRoom(lobby.code)!;
    expect(applySchwarzmarktAction(lobby.code, { art: "hand", spielerId: room.spieler[0].id }, { type: "PING" }).ok).toBe(true);
    const start = applySchwarzmarktAction(lobby.code, { art: "tv", tvId: room.tvId }, { type: "START" });
    expect(start.ok).toBe(true);
    const view = currentLobby("tv:test");
    expect(view?.schwarzmarkt?.status).toBe("RUNNING");
    expect(view?.schwarzmarkt?.phase).toBe("KOFFER_INSIGHT");
    expect(view?.schwarzmarkt?.regeln.maxRunden).toBe(15);
    const json = JSON.stringify(view?.schwarzmarkt);
    expect(json).not.toContain("kofferGeheim");
    expect(view?.schwarzmarkt?.phaseEndetAt).toBeGreaterThan(Date.now() + SM_KOFFER_INSIGHT_MS - 2000);
  });

  it("Trennen vor dem Start entfernt den Spieler; Schließen beendet Raum und Code", async () => {
    const lobby = openLobby("tv:test", "schwarzmarkt");
    await redeemConnectCode({ viewer: gast("g1"), rawCode: lobby.code, guestName: "Anna", now: Date.now() });
    await redeemConnectCode({ viewer: gast("g2"), rawCode: lobby.code, guestName: "Bert", now: Date.now() });

    const view = currentLobby("tv:test")!;
    const geraet = view.devices.find((d) => d.name === "Bert")!;
    const res = controlLobby({ tvId: "tv:test", code: lobby.code, action: "kick", device: geraet.id });
    expect(res.ok).toBe(true);
    expect(getSchwarzmarktRoom(lobby.code)?.spieler.map((s) => s.name)).toEqual(["Anna"]);

    expect(closeLobby("tv:test", lobby.code)).toBe(true);
    expect(currentLobby("tv:test")).toBeNull();
    expect(getSchwarzmarktRoom(lobby.code)).toBeNull();
    expect(getSchwarzmarktSicht(lobby.code, null)).toBeNull();
    const danach = await redeemConnectCode({
      viewer: gast("g3"),
      rawCode: lobby.code,
      now: Date.now(),
    });
    expect(danach.ok).toBe(false);
    if (!danach.ok) expect(["ended", "expired"]).toContain(danach.reason);
  });
});
