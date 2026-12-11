import { describe, expect, it } from "vitest";
import { webauthnSettings } from "./webauthn";

describe("WebAuthn-Hosts", () => {
  it("nutzt hausnsu.de als RP-ID und erlaubt beide Haus-Origins", () => {
    const settings = webauthnSettings(
      new Request("https://hausnsu.de/api/passkeys/options/login", {
        headers: { host: "hausnsu.de" },
      }),
    );
    expect(settings.rpID).toBe("hausnsu.de");
    expect(settings.origins).toContain("https://hausnsu.de");
    expect(settings.origins).toContain("https://167-233-173-198.sslip.io");
  });

  it("nutzt auf der sslip-Adresse deren RP-ID", () => {
    const settings = webauthnSettings(
      new Request("https://167-233-173-198.sslip.io/api/passkeys/options/login", {
        headers: { host: "167-233-173-198.sslip.io" },
      }),
    );
    expect(settings.rpID).toBe("167-233-173-198.sslip.io");
  });

  it("erlaubt lokal localhost", () => {
    const settings = webauthnSettings(
      new Request("http://localhost:3006/api/passkeys/options/login", {
        headers: { host: "localhost:3006" },
      }),
    );
    expect(settings.rpID).toBe("localhost");
    expect(settings.origins).toContain("http://localhost:3006");
  });
});
