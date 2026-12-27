import { getTvPageViewer } from "@/lib/auth";
import { closeLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/** „Lobby schließen“: trennt alle Geräte, der Code verfällt sofort. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher schließt die Lobby." }, { status: 403, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 4) : null;
  const closed = closeLobby(viewer.personId, code);
  return Response.json({ ok: true, closed }, { headers: NO_STORE });
}
