import { getViewer } from "@/lib/auth";
import { deleteOwnAbo } from "@/lib/push/abo";

export const dynamic = "force-dynamic";

/** Nur das eigene Abo dieses Geräts entfernen. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  if (viewer.role === "TV") {
    return Response.json({ ok: false, error: "Du hast keinen Zugang. Frag eine berechtigte Person." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const endpoint =
    body && typeof body === "object" && typeof (body as { endpoint?: unknown }).endpoint === "string"
      ? (body as { endpoint: string }).endpoint.trim()
      : "";
  if (!endpoint || endpoint.length > 2000) {
    return Response.json({ ok: false, error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }

  await deleteOwnAbo(endpoint, viewer.personId);
  return Response.json({ ok: true });
}
