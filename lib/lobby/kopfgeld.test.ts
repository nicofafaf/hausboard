import { beforeEach, describe, expect, it } from "vitest";
import type { Viewer } from "@/lib/access";
import { resetConnectStoreForTests } from "@/lib/connect/store";
import { redeemConnectCode } from "@/lib/connect/server";
import { resetKopfgeldRuntimeForTests, getKopfgeldRoom, applyKopfgeldAction, getKopfgeldSicht } from "@/lib/kopfgeld/runtime";
import { closeLobby, currentLobby, openLobby } from "./service";

function gast(sessionId: string): Viewer {
  return { kind: "guest", role: "GUEST", expiresAt: Date.now() + 600_000, sessionId };
}

describe("KOPFGELD in der einen Lobby", () => {
  beforeEach(() => {
    resetConnectStoreForTests();
    resetKopfgeldRuntimeForTests();
  });

  it("öffnet die Lobby am TV mit Code, Geräten und Kopfgeld-Sicht", async () => {
    const lobby = openLobby("tv:test", "kopfgeld");
    expect(lobby.kind).toBe("kopfgeld");
    expect(lobby.code).toMatch(/^\d{4}$/);
    expect(lobby.target).toBe(`/kopfgeld/${lobby.code}`);
    expect(lobby.kopfgeld?.art).toBe("tv");
    expect(lobby.kopfgeld?.status).toBe("LOBBY");
    expect(currentLobby("tv:test")?.code).toBe(lobby.code);
    expect(getKopfgeldRoom(lobby.code)?.status).toBe("LOBBY");

    const first = await redeemConnectCode({
      viewer: gast("g1"),
      rawCode: lobby.code,
      guestName: "Anna",
      now: Date.now(),
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.kind).toBe("kopfgeld");
      expect(first.target).toBe(`/kopfgeld/${lobby.code}`);
      expect(first.role).toBe("spieler");
    }
    const second = await redeemConnectCode({
      viewer: gast("g2"),
      rawCode: lobby.code,
      guestName: "Bert",
      now: Date.now(),
    });
    expect(second.ok).toBe(true);

    expect(getKopfgeldRoom(lobby.code)?.spieler.map((s) => s.name)).toEqual(["Anna", "Bert"]);
    const view = currentLobby("tv:test");
    expect(view?.devices.map((d) => d.name).sort()).toEqual(["Anna", "Bert"]);
    expect(view?.kopfgeld?.spieler).toHaveLength(2);
  });

  it("sagt bei voller Lobby und laufender Runde einen klaren Grund", async () => {
    const lobby = openLobby("tv:test", "kopfgeld");
    for (let i = 0; i < 6; i += 1) {
      const res = await redeemConnectCode({
        viewer: gast(`g${i}`),
        rawCode: lobby.code,
        guestName: `Gast ${i}`,
        now: Date.now(),
      });
      expect(res.ok).toBe(true);
    }
    const voll = await redeemConnectCode({
      viewer: gast("g7"),
      rawCode: lobby.code,
      guestName: "Zu viel",
      now: Date.now(),
    });
    expect(voll).toMatchObject({ ok: false, status: 409, reason: "full" });

    const room = getKopfgeldRoom(lobby.code)!;
    const tvId = room.tvId;
    const start = applyKopfgeldAction(lobby.code, { art: "tv", tvId }, { type: "START" });
    expect(start.ok).toBe(true);
    const laeuft = await redeemConnectCode({
      viewer: gast("g8"),
      rawCode: lobby.code,
      guestName: "Zuspät",
      now: Date.now(),
    });
    expect(laeuft).toMatchObject({ ok: false, status: 409, reason: "running" });
  });

  it("schließt Raum und Code gemeinsam und beendet die Sitzung", async () => {
    const lobby = openLobby("tv:test", "kopfgeld");
    const gebunden = await redeemConnectCode({
      viewer: gast("g1"),
      rawCode: lobby.code,
      guestName: "Anna",
      now: Date.now(),
    });
    expect(gebunden.ok).toBe(true);
    expect(closeLobby("tv:test", lobby.code)).toBe(true);
    expect(currentLobby("tv:test")).toBeNull();
    expect(getKopfgeldRoom(lobby.code)).toBeNull();
    expect(getKopfgeldSicht(lobby.code, null)).toBeNull();
    const danach = await redeemConnectCode({
      viewer: gast("g2"),
      rawCode: lobby.code,
      now: Date.now(),
    });
    expect(danach.ok).toBe(false);
    if (!danach.ok) expect(["ended", "expired"]).toContain(danach.reason);
  });
});
