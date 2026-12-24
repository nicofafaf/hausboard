import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { checkSecurityPhrase, normalizePhrase, unlockSecurity } from "@/lib/security/phrase";

/** Sicherheitswort prüfen und für 15 Minuten freigeben. Fehler zählen je Person. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || viewer.role !== "ADMIN") {
    return NextResponse.json({ error: "Dafür fehlt dir die Berechtigung. Melde dich mit einer berechtigten Person an." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { phrase?: string } | null;
  const phrase = normalizePhrase(body?.phrase);
  if (!phrase) {
    return NextResponse.json({ error: "Das Sicherheitswort fehlt. Gib es ein." }, { status: 403 });
  }
  const result = await checkSecurityPhrase(viewer.personId, phrase);
  if (!result.ok) {
    const retry = result.reason === "locked" ? Math.ceil(result.retryAfterMs / 1000) : null;
    return NextResponse.json(
      {
        error:
          result.reason === "locked"
            ? `Zu viele Versuche. Warte ${Math.max(1, retry ?? 60)} Sekunden und versuche es erneut.`
            : `Das Sicherheitswort stimmt nicht. Noch ${result.remaining} Versuche.`,
        locked: result.reason === "locked",
      },
      {
        status: 403,
        headers: retry ? { "Retry-After": String(Math.max(1, retry)) } : undefined,
      },
    );
  }
  await unlockSecurity(viewer.personId);
  return NextResponse.json({ ok: true });
}
