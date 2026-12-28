import { describe, expect, it } from "vitest";
import {
  TV_REMOTE_AREAS,
  TV_REMOTE_PAGES,
  applyRemoteCommand,
  defaultRemoteState,
  isRemotePage,
  pageLabel,
  parseRemoteCommand,
} from "./remote";

describe("TV-Seiten in der Fernbedienung", () => {
  it("kennt genau zwei eigene TV-Seiten", () => {
    expect(TV_REMOTE_PAGES.map((page) => page.id)).toEqual(["muell", "sonntag"]);
    expect(TV_REMOTE_PAGES.map((page) => page.stage)).toEqual(["tvmuell", "tvsonntag"]);
    expect(isRemotePage("muell")).toBe(true);
    expect(isRemotePage("sonntag")).toBe(true);
    expect(isRemotePage("budget")).toBe(false);
    expect(pageLabel("muell")).toBe("Müllkarte");
    expect(pageLabel("sonntag")).toBe("Sonntag");
  });

  it("folgt dem echten Bereichsmodell der TV-Navigation und öffnet je Bereich eine echte Seite", () => {
    expect(TV_REMOTE_AREAS.map((area) => area.id)).toEqual([
      "heute",
      "alltag",
      "kueche",
      "spiele",
      "haus",
    ]);
    expect(TV_REMOTE_AREAS.map((area) => area.label)).toEqual([
      "Heute",
      "Alltag",
      "Küche",
      "Spiele",
      "Haus",
    ]);
    expect(TV_REMOTE_AREAS.map((area) => area.href)).toEqual([
      "/tv/buehne",
      "/tv/muell",
      "/tv/essen",
      "/tv/spiele",
      "/tv/haus",
    ]);
  });

  it("prüft Seitenbefehle streng", () => {
    expect(parseRemoteCommand({ kind: "page", page: "muell" })).toEqual({
      kind: "page",
      page: "muell",
    });
    expect(parseRemoteCommand({ kind: "page", page: "sonntag" })).toEqual({
      kind: "page",
      page: "sonntag",
    });
    expect(parseRemoteCommand({ kind: "page", page: "unbekannt" })).toBeNull();
    expect(parseRemoteCommand({ kind: "page" })).toBeNull();
  });

  it("öffnet Müllkarte und Sonntag als eigene TV-Stufe", () => {
    const base = defaultRemoteState();
    const muell = applyRemoteCommand(base, { kind: "page", page: "muell" });
    expect(muell.stage).toBe("tvmuell");
    expect(muell.state.seq).toBe(1);
    expect(muell.state.focus).toBe(base.focus);

    const sonntag = applyRemoteCommand(muell.state, { kind: "page", page: "sonntag" });
    expect(sonntag.stage).toBe("tvsonntag");
    expect(sonntag.state.seq).toBe(2);

    // Jede neue Eingabe führt wieder zurück zur Bühne.
    const back = applyRemoteCommand(sonntag.state, { kind: "home" });
    expect(back.stage).toBe("heute");
  });
});
