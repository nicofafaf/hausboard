/**
 * Formprüfung für Browser-Push-Abos. Der Endpunkt ist ein Geheimnis und wird
 * nur serverseitig gespeichert; die Schlüssel sind Base64url-Strings.
 */
export interface ParsedPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function parsePushSubscription(value: unknown): ParsedPushSubscription | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const endpoint = typeof record.endpoint === "string" ? record.endpoint.trim() : "";
  const keys =
    record.keys && typeof record.keys === "object"
      ? (record.keys as Record<string, unknown>)
      : null;

  if (!endpoint.startsWith("https://") || endpoint.length > 2000) return null;
  const p256dh = typeof keys?.p256dh === "string" ? keys.p256dh.trim() : "";
  const auth = typeof keys?.auth === "string" ? keys.auth.trim() : "";
  if (p256dh.length < 20 || p256dh.length > 200) return null;
  if (auth.length < 8 || auth.length > 100) return null;

  return { endpoint, p256dh, auth };
}
