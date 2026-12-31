import { describe, expect, it } from "vitest";
import type { Viewer } from "@/lib/access";
import { redeemConnectCode } from "@/lib/connect/server";
import {
  resetConnectStoreForTests,
  getSessionByCode,
  listSessionBindings,
} from "@/lib/connect/store";
import { issueConnectSession } from "@/lib/connect/server";
import { closeActivityRoom, getActivityRoom, openTvActivityRoom } from "./runtime";

const jetzt = () => Date.now();

describe("Schritt 1: Direkt-QR und Handy-Kopplung", () => {
  it("dasselbe Handy scannt den QR zweimal: genau eine Person mit gespeichertem Namen", async () => {
    resetConnectStoreForTests();
    const room = openTvActivityRoom("tv:schritt1");
    const issued = issueConnectSession({ context: "activity", tvId: "tv:schritt1", roomCode: room.code });
    expect(issued.active).toBe(true);
    const viewer = {
      kind: "guest",
      role: "GUEST",
      expiresAt: jetzt() + 3_600_000,
      sessionId: "gast-handy-a",
    } as Viewer;
    const erste = await redeemConnectCode({
      viewer,
      rawCode: room.code,
      guestName: "Oma",
      deviceId: "handy-a",
      now: jetzt(),
    });
    expect(erste.ok).toBe(true);
    if (!erste.ok) return;
    expect(erste.href).toBe(`/activity/${room.code}`);
    const zweite = await redeemConnectCode({
      viewer: { ...viewer, expiresAt: jetzt() + 3_600_000 },
      rawCode: room.code,
      guestName: "Oma",
      deviceId: "handy-a",
      now: jetzt() + 50,
    });
    expect(zweite.ok).toBe(true);
    const spieler = getActivityRoom(room.code)?.players ?? [];
    expect(spieler).toHaveLength(1);
    expect(spieler[0]?.name).toBe("Oma");
    const session = getSessionByCode(room.code)!;
    expect(listSessionBindings(session.id)).toHaveLength(1);
    closeActivityRoom(room.code);
  });

  it("Gast ohne Handy: erscheint im Team, zählt als bereit und bleibt ohne Live-Punkt", async () => {
    resetConnectStoreForTests();
    const room = openTvActivityRoom("tv:schritt1b");
    const viewerA = { kind: "guest", role: "GUEST", expiresAt: jetzt() + 3_600_000, sessionId: "gast-a" } as Viewer;
    const viewerB = { kind: "guest", role: "GUEST", expiresAt: jetzt() + 3_600_000, sessionId: "gast-b" } as Viewer;
    issueConnectSession({ context: "activity", tvId: "tv:schritt1b", roomCode: room.code });
    await redeemConnectCode({ viewer: viewerA, rawCode: room.code, guestName: "Nico", deviceId: "d-a", now: jetzt() });
    await redeemConnectCode({ viewer: viewerB, rawCode: room.code, guestName: "Clara", deviceId: "d-b", now: jetzt() });
    const { addActivityGuestInRoom } = await import("./runtime");
    const actor = getActivityRoom(room.code)!.hostId;
    const result = addActivityGuestInRoom(room.code, actor, "Oma", "t1");
    expect(result.error).toBeNull();
    const roomNow = getActivityRoom(room.code)!;
    const oma = roomNow.players.find((player) => player.name === "Oma")!;
    expect(oma.teamId).toBe("t1");
    expect(oma.bereit).toBe(true);
    expect(oma.ohneHandy).toBe(true);
    closeActivityRoom(room.code);
  });
});
