import { describe, expect, it } from "vitest";
import { focusStep, TV_FOCUS_HELP } from "./tv-focus";

describe("FamilieParty – TV-Fokusmodell", () => {
  it("läuft mit den Pfeiltasten vorwärts und rückwärts im Kreis", () => {
    expect(focusStep(4, 0, "ArrowRight")).toBe(1);
    expect(focusStep(4, 0, "ArrowDown")).toBe(1);
    expect(focusStep(4, 3, "ArrowRight")).toBe(0);
    expect(focusStep(4, 0, "ArrowLeft")).toBe(3);
    expect(focusStep(4, 0, "ArrowUp")).toBe(3);
    expect(focusStep(4, 1, "ArrowLeft")).toBe(0);
  });

  it("springt mit Home und End an die Enden", () => {
    expect(focusStep(4, 2, "Home")).toBe(0);
    expect(focusStep(4, 1, "End")).toBe(3);
  });

  it("startet ohne aktiven Fokus beim ersten Element", () => {
    expect(focusStep(4, -1, "ArrowRight")).toBe(0);
    expect(focusStep(4, -1, "ArrowLeft")).toBe(3);
  });

  it("bewegt bei Enter und Escape nicht selbst", () => {
    expect(focusStep(4, 2, "Enter")).toBeNull();
    expect(focusStep(4, 2, "Escape")).toBeNull();
    expect(focusStep(0, 0, "ArrowRight")).toBeNull();
  });

  it("nennt die Tastenbelegung für die Bühne", () => {
    expect(TV_FOCUS_HELP).toContain("Enter");
    expect(TV_FOCUS_HELP).toContain("Escape");
  });
});
