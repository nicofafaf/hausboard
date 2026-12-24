import { describe, expect, it } from "vitest";
import { LOGIN_ERRORS, loginMessageForError } from "./messages";

describe("Anmeldung: warme Fehlersprache", () => {
  it("sagt bei falschem Code freundlich Bescheid", () => {
    expect(LOGIN_ERRORS.wrong).toBe("Der Code passt nicht. Gib ihn neu ein.");
  });

  it("übersetzt alte Fehlercodes der Adresse", () => {
    expect(loginMessageForError("code")).toBe(LOGIN_ERRORS.wrong);
    expect(loginMessageForError("gesperrt")).toBe(LOGIN_ERRORS.locked);
    expect(loginMessageForError("abgemeldet")).toBe(LOGIN_ERRORS.loggedOut);
    expect(loginMessageForError(null)).toBeNull();
    expect(loginMessageForError("unbekannt")).toBeNull();
  });

  it("nutzt nie Systemtext", () => {
    for (const text of Object.values(LOGIN_ERRORS)) {
      expect(/error|invalid|failed|exception|undefined/i.test(text)).toBe(false);
      expect(text.length).toBeGreaterThan(10);
    }
  });
});
