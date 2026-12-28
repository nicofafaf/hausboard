import { describe, expect, it } from "vitest";
import { REMOTE_POLL_MAX_MS, REMOTE_POLL_MS, pollDelay, pollStatusText } from "./remotePoll";

describe("Fernbedienung: Abfragetakt", () => {
  it("fragt im Normalfall alle 400 ms ab", () => {
    expect(pollDelay(0)).toBe(REMOTE_POLL_MS);
    expect(pollDelay(-1)).toBe(REMOTE_POLL_MS);
    expect(pollDelay(Number.NaN)).toBe(REMOTE_POLL_MS);
  });

  it("wartet bei Fehlern ruhig länger", () => {
    expect(pollDelay(1)).toBe(800);
    expect(pollDelay(2)).toBe(1600);
    expect(pollDelay(3)).toBe(3200);
    expect(pollDelay(4)).toBe(6400);
  });

  it("deckelt den Abstand bei 6400 ms", () => {
    expect(pollDelay(5)).toBe(REMOTE_POLL_MAX_MS);
    expect(pollDelay(50)).toBe(REMOTE_POLL_MAX_MS);
  });

  it("nennt den ruhigen Zustand ohne Fehler und mit Fehler", () => {
    expect(pollStatusText(0)).toBe("Verbunden.");
    expect(pollStatusText(2)).toContain("Verbindung weg");
    expect(pollStatusText(2)).toContain("Neuer Versuch");
  });
});
