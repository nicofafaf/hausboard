import { describe, expect, it } from "vitest";
import { roomState } from "./roomState";

describe("Raumzustand", () => {
  it("nennt heute fällige Räume zuerst", () => {
    expect(roomState({ tasksVisible: true, openCount: 4, dueToday: true })).toEqual({
      key: "today",
      label: "Heute fällig",
    });
  });

  it("nennt offene Räume mit Anzahl", () => {
    expect(roomState({ tasksVisible: true, openCount: 3, dueToday: false })).toEqual({
      key: "open",
      label: "3 offen",
    });
    expect(roomState({ tasksVisible: true, openCount: 1 })).toEqual({
      key: "open",
      label: "1 offen",
    });
  });

  it("nennt ruhige und private Räume", () => {
    expect(roomState({ tasksVisible: true, openCount: 0, dueToday: true })).toEqual({
      key: "quiet",
      label: "Alles ruhig",
    });
    expect(roomState({ tasksVisible: false, openCount: 0 })).toEqual({
      key: "private",
      label: "Privat",
    });
  });
});
