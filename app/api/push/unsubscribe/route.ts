import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parsePushSubscription } from "@/lib/push/subscription";

export const dynamic = "force-dynamic";

/** Nur das eigene Abo dieses Geräts entfernen. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Bitte zuerst anmelden." }, { status: 401 });
  }
  if (viewer.role === "TV") {
    return Response.json({ ok: false, error: "Kein Zugang." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const endpoint =
    body && typeof body === "object" && typeof (body as { endpoint?: unknown }).endpoint === "string"
      ? (body as { endpoint: string }).endpoint.trim()
      : "";
  if (!endpoint || endpoint.length > 2000) {
    return Response.json({ ok: false, error: "Ungültiger Endpunkt." }, { status: 400 });
  }

  await prisma.pushSubscription.deleteMany({
    where: { endpoint, personId: viewer.personId },
  });
  return Response.json({ ok: true });
}
