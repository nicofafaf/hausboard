import { createTvDevice, destroyTvDevice } from "@/lib/tv/device";

export const dynamic = "force-dynamic";

/**
 * TV-Geräte-Cookie: Jeder Fernseher, der eine /tv-Seite öffnet, bekommt leise
 * eine TV-Sitzung (Rolle TV, 180 Tage, Cookie `hausboard_tv`). Das ist derselbe
 * Gerätezugang wie früher der Knopf „Dieses Gerät koppeln“ – nur automatisch,
 * damit der TV auch ohne Bewohner-Konto als Gerät auftritt. Ein vorhandenes
 * Cookie bleibt bestehen (keine zweite Sitzung).
 */
export async function POST() {
  try {
    await createTvDevice();
    return Response.json({ ok: true, device: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { ok: false, error: "Das TV-Gerät konnte nicht angemeldet werden." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** TV-Gerät abmelden (Sitzung löschen, Cookie entfernen) – z. B. für Prüfläufe. */
export async function DELETE() {
  await destroyTvDevice().catch(() => undefined);
  return Response.json({ ok: true, device: false }, { headers: { "Cache-Control": "no-store" } });
}
