import { getWeltRoom } from "@/lib/spielewelt/runtime";

export const dynamic = "force-dynamic";

/**
 * Kleine Latenzmessung: Der Client schickt seine Uhrmarke `t` und misst die
 * Zeit bis zur Antwort selbst. Der Server gibt nur seine eigene Zeit zurück.
 * Kein Geheimnis, keine Daten – deshalb ohne Anmeldung, damit auch das
 * Latenz-Skript zwei Clients simulieren kann.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!getWeltRoom(code)) {
    return Response.json({ ok: false, error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  }
  const t = Number(new URL(request.url).searchParams.get("t"));
  return Response.json(
    { ok: true, t: Number.isFinite(t) ? t : null, serverAt: Date.now() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
