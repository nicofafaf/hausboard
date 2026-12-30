import { getViewer } from "@/lib/auth";
import { leseTestgeraete, raeumeTestgeraeteAuf } from "@/lib/tv/testgeraete";

export const dynamic = "force-dynamic";

/** Nur ein Bewohner (ADMIN) darf Kopplungen sehen und aufräumen. */
async function adminZugriff(): Promise<boolean> {
  const viewer = await getViewer();
  return Boolean(viewer && viewer.kind === "family" && viewer.role === "ADMIN");
}

/** Stand: wie viele Kopplungen es gibt und wie viele davon vom Testlauf stammen. */
export async function GET() {
  if (!(await adminZugriff())) {
    return Response.json({ error: "Dafür fehlt dir die Berechtigung." }, { status: 403 });
  }
  const stand = await leseTestgeraete();
  return Response.json(stand, { headers: { "Cache-Control": "no-store" } });
}

/** Entfernt alle Kopplungen von Testläufen; echte Handys bleiben gekoppelt. */
export async function DELETE() {
  if (!(await adminZugriff())) {
    return Response.json({ error: "Dafür fehlt dir die Berechtigung." }, { status: 403 });
  }
  const ergebnis = await raeumeTestgeraeteAuf();
  return Response.json({ ok: true, ...ergebnis }, { headers: { "Cache-Control": "no-store" } });
}
