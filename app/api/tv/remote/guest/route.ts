import { getViewer } from "@/lib/auth";
import { getTvViewer } from "@/lib/tv/device";
import { canToggleGuestControl } from "@/lib/tv/remote";
import { readGuestControl, writeGuestControl } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/**
 * Ein Bewohner (ADMIN) oder das gekoppelte TV-Gerät selbst sperrt oder
 * erlaubt die Steuerung für Gäste. Der offene TV-Zugang ohne Gerät und Gäste
 * nicht.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  const tvDevice = await getTvViewer();
  const istBewohner = viewer?.kind === "family" && canToggleGuestControl(viewer.role);
  const istTvGeraet = tvDevice !== null && canToggleGuestControl(tvDevice.role, { tvDevice: true });
  if (!viewer && !tvDevice) {
    return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  if (!istBewohner && !istTvGeraet) {
    return Response.json({ error: "Das entscheidet ein Bewohner. Frag eine Bewohner-Person." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { allow?: unknown } | null;
  if (typeof body?.allow !== "boolean") {
    return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }
  const guestControl = await writeGuestControl(body.allow);
  return Response.json({ ok: true, guestControl }, { headers: { "Cache-Control": "no-store" } });
}

/** Jeder angemeldete Zuschauer und das TV-Gerät lesen den Zustand. */
export async function GET() {
  const viewer = await getViewer();
  const tvDevice = await getTvViewer();
  if (!viewer && !tvDevice) {
    return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  return Response.json(
    { guestControl: await readGuestControl() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
