import { beforeEach, describe, expect, it } from "vitest";
import {
  CONNECT_CODE_LENGTH,
  connectAccess,
  connectErrorReason,
  connectTargetHref,
  isConnectCode,
  normalizeConnectCode,
} from "./code";
import {
  activeBindingCount,
  activityCarryBindings,
  attachBindingToSession,
  bindSession,
  endSession,
  endedCodeInfo,
  getBinding,
  getBindingRecord,
  getSessionByCode,
  getSessionByKey,
  issueSession,
  releaseBinding,
  resetConnectStoreForTests,
} from "./store";

const T = 1_800_000_000_000;

function issue(overrides: Partial<Parameters<typeof issueSession>[0]> = {}) {
  return issueSession({
    key: "activity:1234",
    kind: "activity",
    context: "activity",
    title: "Activity",
    roomCode: "1234",
    target: "/activity/1234",
    role: "activity",
    tvId: "tv:1",
    now: T,
    ...overrides,
  });
}

describe("Runden-Code: Regeln", () => {
  it("nimmt vier Ziffern und entfernt Leerzeichen", () => {
    expect(CONNECT_CODE_LENGTH).toBe(4);
    expect(normalizeConnectCode(" 12 3a4 ")).toBe("1234");
    expect(isConnectCode("1234")).toBe(true);
    expect(isConnectCode("123")).toBe(false);
    expect(isConnectCode("12a4")).toBe(false);
  });

  it("sagt bei falschem, abgelaufenem und gesperrtem Code einen klaren Grund", () => {
    expect(connectErrorReason(400, "invalid")).toBe("invalid");
    expect(connectErrorReason(410, "expired")).toBe("expired");
    expect(connectErrorReason(410, "ended")).toBe("ended");
    expect(connectErrorReason(403, "locked")).toBe("locked");
    expect(connectErrorReason(0)).toBe("offline");
  });

  it("Rechte: Admin darf die Fernbedienung, Familien und Gäste nur mit Freigabe", () => {
    expect(connectAccess("activity", "GUEST", false)).toBe("ok");
    expect(connectAccess("spiel", "GUEST", false)).toBe("ok");
    expect(connectAccess("remote", "ADMIN", false)).toBe("ok");
    expect(connectAccess("remote", "GUEST", false)).toBe("locked");
    expect(connectAccess("remote", "GUEST", true)).toBe("ok");
    expect(connectAccess("remote", "FAMILY", false)).toBe("locked");
    expect(connectAccess("remote", "TV", true)).toBe("locked");
  });

  it("Gäste bekommen beim Spiel still den Namen Gast", () => {
    expect(connectTargetHref("/spiele/quiz/123456", "spiel", "guest")).toBe(
      "/spiele/quiz/123456?name=Gast",
    );
    expect(connectTargetHref("/spiele/quiz/123456", "spiel", "family")).toBe(
      "/spiele/quiz/123456",
    );
    expect(connectTargetHref("/activity/1234", "activity", "guest")).toBe("/activity/1234");
  });
});

describe("Runden-Code: eine Runde, ein Code", () => {
  beforeEach(() => resetConnectStoreForTests());

  it("gibt für dieselbe Runde denselben Code und für eine neue Runde einen frischen", () => {
    const first = issue();
    expect(isConnectCode(first.code)).toBe(true);
    const again = issue();
    expect(again.code).toBe(first.code);
    expect(again.id).toBe(first.id);

    const second = issue({ key: "activity:5678", roomCode: "5678", target: "/activity/5678" });
    expect(second.code).not.toBe(first.code);
    expect(isConnectCode(second.code)).toBe(true);
  });

  it("beendet die Runde: Code verfällt und die nächste Runde bekommt einen neuen", () => {
    const first = issue();
    endSession(first, "ended", T + 1);
    expect(getSessionByCode(first.code)).toBeNull();
    expect(endedCodeInfo(first.code)?.reason).toBe("ended");

    const next = issueSession({
      key: "activity:1234",
      kind: "activity",
      context: "activity",
      title: "Activity",
      roomCode: "1234",
      target: "/activity/1234",
      role: "activity",
      tvId: "tv:1",
      now: T + 2,
    });
    expect(next.code).not.toBe(first.code);
    expect(getSessionByKey("activity:1234")?.id).toBe(next.id);
  });

  it("lässt zwei Handys an dieselbe Runde und löst erst beim Trennen", () => {
    const session = issue();
    const a = bindSession(session, { identityKey: "p:1", viewerRole: "ADMIN", name: "Nico" }, { now: T });
    const b = bindSession(session, { identityKey: "p:2", viewerRole: "GUEST", name: "Gast" }, { now: T });
    expect(activeBindingCount(session)).toBe(2);
    expect(a.role).toBe("activity");
    expect(b.viewerRole).toBe("GUEST");

    const first = releaseBinding(a.token, T + 1);
    expect(first?.binding.identityKey).toBe("p:1");
    expect(first?.sessionEnded).toBe(false);
    expect(activeBindingCount(session)).toBe(1);
    expect(getBinding(a.token)).toBeNull();
    expect(getBinding(b.token)).not.toBeNull();
  });

  it("Doppel-Tab: dasselbe Handy (gleiche deviceId) übernimmt die Bindung, kein zweiter Geist", () => {
    const session = issue();
    const erst = bindSession(
      session,
      { identityKey: "g:gast", viewerRole: "GUEST", name: "Oma" },
      { now: T, deviceId: "dev-1" },
    );
    const zweiterTab = bindSession(
      session,
      { identityKey: "g:gast", viewerRole: "GUEST", name: "Oma" },
      { now: T + 5, deviceId: "dev-1" },
    );
    expect(zweiterTab.token).not.toBe(erst.token);
    expect(getBinding(erst.token)).toBeNull();
    expect(getBinding(zweiterTab.token)?.name).toBe("Oma");
    expect(activeBindingCount(session)).toBe(1);
  });

  it("beendet die Fernbedienung erst, wenn kein Handy mehr dran ist", () => {
    const remote = issue({
      key: "live:tv:1",
      kind: "remote",
      context: "remote",
      title: "Fernbedienung",
      roomCode: null,
      target: "/fernbedienung/steuern",
      role: "fernbedienung",
      ttlMs: 120_000,
    });
    const a = bindSession(remote, { identityKey: "p:1", viewerRole: "ADMIN", name: "Nico" }, { now: T });
    const b = bindSession(remote, { identityKey: "p:2", viewerRole: "ADMIN", name: "Selina" }, { now: T });
    expect(releaseBinding(a.token, T + 1)?.sessionEnded).toBe(false);
    expect(remote.endedAt).toBeNull();
    expect(releaseBinding(b.token, T + 2)?.sessionEnded).toBe(true);
    expect(remote.endedAt).toBe(T + 2);
    expect(getSessionByCode(remote.code)).toBeNull();
  });

  it("merkt sich beendete Bindungen, damit auch das zweite Handy \"beendet\" erfährt", () => {
    const session = issue();
    const a = bindSession(session, { identityKey: "p:1", viewerRole: "ADMIN", name: "Nico" }, { now: T });
    const b = bindSession(session, { identityKey: "p:2", viewerRole: "GUEST", name: "Gast" }, { now: T });
    endSession(session, "ended", T + 5);
    expect(getBinding(a.token)).toBeNull();
    expect(getBinding(b.token)).toBeNull();
    expect(getBindingRecord(a.token)?.releasedAt).toBe(T + 5);
    expect(getBindingRecord(b.token)?.releasedAt).toBe(T + 5);
    expect(getBindingRecord(b.token)?.sessionId).toBe(session.id);
  });

  it("ein unbekannter Code hat keine Runde und keinen End-Zustand", () => {
    expect(getSessionByCode("9999")).toBeNull();
    expect(endedCodeInfo("9999")).toBeNull();
  });

  it("ein gescanntes Handy bleibt an derselben TV-Partie, auch über „Neue Partie“", () => {
    const alt = issue();
    const handy = bindSession(alt, { identityKey: "g:gast", viewerRole: "GUEST", name: "Gast" }, { now: T });
    const getrennt = bindSession(alt, { identityKey: "p:2", viewerRole: "ADMIN", name: "Selina" }, { now: T });
    releaseBinding(getrennt.token, T + 1);
    endSession(alt, "ended", T + 2);
    const carry = activityCarryBindings("tv:1", T + 3);
    expect(carry.map((entry) => entry.token)).toEqual([handy.token]);
    expect(activityCarryBindings("tv:2", T + 3)).toEqual([]);
    const neu = issue({ key: "activity:5678", code: "5678", roomCode: "5678", target: "/activity/5678" });
    expect(attachBindingToSession(handy.token, neu.id, T + 4)).toBe(true);
    expect(getBinding(handy.token)?.sessionId).toBe(neu.id);
    expect(getBinding(handy.token)?.releasedAt).toBeNull();
    expect(getBindingRecord(getrennt.token)?.releasedAt).toBe(T + 1);
    expect(activeBindingCount(neu)).toBe(1);
  });
});
