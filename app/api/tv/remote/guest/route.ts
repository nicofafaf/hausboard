import { getViewer } from "@/lib/auth";
import { canToggleGuestControl } from "@/lib/tv/remote";
import { readGuestControl, writeGuestControl } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/** Ein Bewohner (ADMIN) sperrt oder erlaubt die Steuerung für Gäste. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const role = viewer.kind === "family" ? viewer.role : "GUEST";
  if (!canToggleGuestControl(role)) {
    return Response.json({ error: "Nur ein Bewohner entscheidet das." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { allow?: unknown } | null;
  if (typeof body?.allow !== "boolean") {
    return Response.json({ error: "Unbekannter Zustand" }, { status: 400 });
  }
  const guestControl = await writeGuestControl(body.allow);
  return Response.json({ ok: true, guestControl }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  return Response.json(
    { guestControl: await readGuestControl() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
