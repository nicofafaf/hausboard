import { headers } from "next/headers";
import { getTvPageViewer, getViewer } from "@/lib/auth";
import type { RemoteIdentity } from "@/lib/tv/remote";
import {
  countPairedRemotes,
  hasActivePairCode,
  issuePairCode,
  pairRemoteDevice,
} from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/**
 * Der TV holt sich einen frischen sechsstelligen Code, den er anzeigt.
 * Mit ?status=1 fragt er nur, ob ein Handy gekoppelt ist und ob sein Code
 * noch gilt – ohne einen neuen Code auszugeben.
 */
export async function GET(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der TV darf den Code lesen" }, { status: 403 });
  }
  const statusOnly = new URL(request.url).searchParams.get("status") === "1";
  const pairedCount = await countPairedRemotes();
  if (statusOnly) {
    const pairCodeActive = await hasActivePairCode(viewer.personId);
    return Response.json(
      { paired: pairedCount > 0, pairedCount, pairCodeActive },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const issued = await issuePairCode(viewer.personId);
  return Response.json(
    { ...issued, paired: pairedCount > 0, pairedCount },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Das Handy tippt den Code ein und ist danach dauerhaft gekoppelt. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const identity: RemoteIdentity =
    viewer.kind === "family"
      ? { personId: viewer.personId, name: viewer.name, role: viewer.role }
      : { personId: null, name: "Gast", role: "GUEST" };
  if (identity.role === "TV") {
    return Response.json({ error: "Der TV koppelt sich nicht selbst" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const userAgent = (await headers()).get("user-agent") ?? undefined;
  const result = await pairRemoteDevice(identity, code, { deviceName: userAgent });

  if (!result.ok) {
    if (result.reason === "locked") {
      return Response.json(
        { error: "Gäste dürfen den TV gerade nicht steuern.", reason: "locked" },
        { status: 403 },
      );
    }
    if (result.reason === "expired") {
      return Response.json(
        { error: "Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.", reason: "expired" },
        { status: 400 },
      );
    }
    if (result.reason === "no-code") {
      return Response.json(
        {
          error: "Am TV ist gerade kein Code. Frag jemanden am Fernseher oder warte einen Moment.",
          reason: "no-code",
        },
        { status: 400 },
      );
    }
    return Response.json(
      { error: "Der Code passt nicht. Bitte noch einmal.", reason: "invalid" },
      { status: 400 },
    );
  }
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
