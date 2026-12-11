/** RP-ID und erlaubte Origins. Lokal testen wir mit localhost, live nur die zwei Haus-Hosts. */
const PRODUCTION_ORIGINS = [
  "https://hausnsu.de",
  "https://167-233-173-198.sslip.io",
];

export type WebAuthnSettings = {
  rpID: string;
  rpName: string;
  origins: string[];
};

export function webauthnSettings(request: Request): WebAuthnSettings {
  const url = new URL(request.url);
  const host = (request.headers.get("host") ?? url.host).split(":")[0].toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const configured = process.env.WEBAUTHN_RP_ID?.trim();
  const rpID = configured || (local ? host : host.endsWith("sslip.io") ? host : "hausnsu.de");

  const allowed = (process.env.WEBAUTHN_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const origins = allowed.length > 0 ? allowed : [...PRODUCTION_ORIGINS];
  if (local) {
    for (const port of [url.port, "3000", "3006"]) {
      const origin = `http://${host}${port ? `:${port}` : ""}`;
      if (!origins.includes(origin)) origins.push(origin);
    }
  }
  return { rpID, rpName: "Hausboard", origins };
}

export function publicKeyBytes(value: string): Uint8Array<ArrayBuffer> {
  const bytes = Buffer.from(value, "base64url");
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}
