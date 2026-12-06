import { describe, expect, it } from "vitest";
import { buildPushMessage, isPushWindow } from "./messages";
import { parsePushSubscription } from "./subscription";

describe("Push-Nachrichten", () => {
  it("sendet nur zwischen 18:00 und 21:00", () => {
    expect(isPushWindow(17 * 60 + 59)).toBe(false);
    expect(isPushWindow(18 * 60)).toBe(true);
    expect(isPushWindow(20 * 60 + 59)).toBe(true);
    expect(isPushWindow(21 * 60)).toBe(false);
  });

  it("nennt beim Wochenstart nur die kommende Person", () => {
    const message = buildPushMessage({
      kind: "wochenstart",
      dayKey: "2026-12-06",
      assigneeName: "Selina",
    });
    expect(message.title).toContain("Wochenstart");
    expect(message.body).toBe("Nächste Woche ist Selina dran.");
    expect(message.url).toBe("/woche");
    expect(message.body).not.toContain("Küche");
  });

  it("formuliert den Tagesabschluss ohne Titel oder private Details", () => {
    expect(
      buildPushMessage({ kind: "tagesabschluss", dayKey: "2026-12-07", openCount: 1 }).body,
    ).toBe("Ein Ding wartet noch auf dich.");
    expect(
      buildPushMessage({ kind: "tagesabschluss", dayKey: "2026-12-07", openCount: 3 }).body,
    ).toBe("3 Dinge warten noch auf dich.");
    expect(
      buildPushMessage({ kind: "tagesabschluss", dayKey: "2026-12-07", openCount: 0 }).body,
    ).toBe("Alles erledigt für heute.");
  });

  it("hängt den Müll an den Tagesabschluss an, ohne eine zweite Nachricht zu erzeugen", () => {
    const both = buildPushMessage({
      kind: "tagesabschluss",
      dayKey: "2026-12-07",
      openCount: 3,
      wasteTomorrow: ["Restmüll", "Gelber Sack"],
    });
    expect(both.title).toBe("HausBoard · Tagesabschluss");
    expect(both.body).toBe(
      "3 Dinge warten noch auf dich. Morgen: Restmüll + Gelber Sack rausstellen.",
    );
    expect(both.tag).toBe("hb-day-2026-12-07");

    const onlyWaste = buildPushMessage({
      kind: "tagesabschluss",
      dayKey: "2026-12-07",
      openCount: 0,
      wasteTomorrow: ["Restmüll"],
    });
    expect(onlyWaste.title).toBe("HausBoard · Müll");
    expect(onlyWaste.body).toBe("Morgen: Restmüll rausstellen.");
    expect(onlyWaste.url).toBe("/muell");
  });

  it("nennt den Müll auch im Wochenstart", () => {
    const message = buildPushMessage({
      kind: "wochenstart",
      dayKey: "2026-12-06",
      assigneeName: "Selina",
      wasteTomorrow: ["Restmüll"],
    });
    expect(message.body).toBe(
      "Nächste Woche ist Selina dran. Morgen: Restmüll rausstellen.",
    );
  });

  it("akzeptiert nur vollständige HTTPS-Abos", () => {
    expect(
      parsePushSubscription({
        endpoint: "https://push.example.invalid/abc",
        keys: { p256dh: "x".repeat(30), auth: "y".repeat(12) },
      }),
    ).not.toBeNull();
    expect(
      parsePushSubscription({
        endpoint: "http://push.example.invalid/abc",
        keys: { p256dh: "x".repeat(30), auth: "y".repeat(12) },
      }),
    ).toBeNull();
    expect(parsePushSubscription({ endpoint: "https://push.example.invalid/abc" })).toBeNull();
  });
});
