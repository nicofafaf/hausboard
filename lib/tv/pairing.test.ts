import { describe, expect, it } from "vitest";
import {
  PAIR_ERROR_TEXT,
  PAIR_PRESENCE_TEXT,
  pairHintFor,
  PAIR_STEPS,
  pairErrorForResponse,
  pairPhoneStep,
  pairPresenceFor,
  pairStepNumber,
  pairTvState,
} from "./pairing";

describe("TV-Kopplung als geführter Moment", () => {
  it("hat drei klare Schritte", () => {
    expect(PAIR_STEPS.map((step) => step.label)).toEqual([
      "Code am TV zeigen",
      "Am Handy bestätigen",
      "Fertig",
    ]);
    expect(pairStepNumber({ hasInput: false, done: false })).toBe(1);
    expect(pairStepNumber({ hasInput: true, done: false })).toBe(2);
    expect(pairStepNumber({ hasInput: true, done: true })).toBe(3);
    expect(pairPhoneStep({ paired: true })).toBe(3);
  });

  it("übersetzt Serverantworten in warme Zustände", () => {
    expect(pairErrorForResponse(400, "invalid")).toBe("invalid");
    expect(pairErrorForResponse(400, "expired")).toBe("expired");
    expect(pairErrorForResponse(400, "no-code")).toBe("no-code");
    expect(pairErrorForResponse(403, "locked")).toBe("locked");
    expect(pairErrorForResponse(500, null)).toBe("no-code");
    expect(pairErrorForResponse(0, null)).toBe("offline");
  });

  it("sagt bei falschem und abgelaufenem Code freundlich Bescheid", () => {
    expect(PAIR_ERROR_TEXT.empty).toBe("Der Code hat fünf Ziffern. Tippe alle ein.");
    expect(PAIR_ERROR_TEXT.empty).not.toMatch(/sechs|Bitte/i);
    expect(PAIR_ERROR_TEXT.invalid).toBe("Der Code passt nicht. Tippe ihn neu ein.");
    expect(PAIR_ERROR_TEXT.expired).toMatch(/abgelaufen/i);
    expect(PAIR_ERROR_TEXT["no-code"]).toMatch(/kein Code/i);
    expect(PAIR_ERROR_TEXT.offline).toMatch(/Keine Verbindung/i);
  });

  it("sagt am Handy, ob der TV wartet, gekoppelt ist oder keinen gültigen Code hat", () => {
    expect(pairPresenceFor({ pairedCount: 1, activeCodes: 1, expiredCodes: 0 })).toBe("paired");
    expect(pairPresenceFor({ pairedCount: 0, activeCodes: 1, expiredCodes: 0 })).toBe("code");
    expect(pairPresenceFor({ pairedCount: 0, activeCodes: 0, expiredCodes: 2 })).toBe("expired");
    expect(pairPresenceFor({ pairedCount: 0, activeCodes: 0, expiredCodes: 0 })).toBe("no-code");
    expect(PAIR_PRESENCE_TEXT.code).toContain("wartet");
    expect(PAIR_PRESENCE_TEXT.paired).toContain("gekoppelt");
    expect(PAIR_PRESENCE_TEXT.expired).toContain("abgelaufen");
    expect(PAIR_PRESENCE_TEXT["no-code"]).toContain("kein Code");
  });

  it("sagt bei jedem Kopplungszustand einen klaren nächsten Schritt", () => {
    expect(pairHintFor("code")).toBe("Der Code steht am Fernseher. Er gilt fünf Minuten.");
    expect(pairHintFor("expired")).toMatch(/neuer Code/i);
    expect(pairHintFor("no-code")).toMatch(/Kopplung/i);
    for (const presence of ["code", "expired", "no-code"] as const) {
      expect(pairHintFor(presence)).not.toMatch(/Bitte|sechs/i);
    }
  });

  it("zeigt am TV den richtigen Zustand", () => {
    expect(pairTvState({ loading: false, error: false, offline: false, paired: false, hasCode: true })).toBe("code");
    expect(pairTvState({ loading: false, error: false, offline: false, paired: true, hasCode: true })).toBe("done");
    expect(pairTvState({ loading: false, error: true, offline: false, paired: false, hasCode: false })).toBe("no-code");
    expect(pairTvState({ loading: false, error: false, offline: true, paired: false, hasCode: false })).toBe("offline");
    expect(pairTvState({ loading: true, error: false, offline: false, paired: false, hasCode: false })).toBe("loading");
  });
});
