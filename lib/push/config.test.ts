import { describe, expect, it } from "vitest";
import { DEFAULT_SUBJECT } from "./keys";
import { vapidFromEnv } from "./config";

describe("VAPID-Konfiguration aus der Umgebung", () => {
  it("liest die drei Schlüssel nur aus der Umgebung", () => {
    const config = vapidFromEnv({
      VAPID_PUBLIC_KEY: "pub-test",
      VAPID_PRIVATE_KEY: "priv-test",
      VAPID_SUBJECT: "mailto:test@example.invalid",
    });
    expect(config).toEqual({
      publicKey: "pub-test",
      privateKey: "priv-test",
      subject: "mailto:test@example.invalid",
    });
  });

  it("nimmt den Standard-Betreff, wenn VAPID_SUBJECT fehlt", () => {
    expect(
      vapidFromEnv({ VAPID_PUBLIC_KEY: "pub-test", VAPID_PRIVATE_KEY: "priv-test" })?.subject,
    ).toBe(DEFAULT_SUBJECT);
  });

  it("bleibt ohne Schlüssel still und erfindet kein Paar", () => {
    expect(vapidFromEnv({})).toBeNull();
    expect(vapidFromEnv({ VAPID_PUBLIC_KEY: "pub-test" })).toBeNull();
    expect(vapidFromEnv({ VAPID_PUBLIC_KEY: "pub-test", VAPID_PRIVATE_KEY: "  " })).toBeNull();
  });
});
