import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendTestPush } from "@/lib/push/scheduler";

export const dynamic = "force-dynamic";

/** Testmeldung an genau dieses Gerät. Ergebnis und Fehler bleiben ehrlich. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Bitte zuerst anmelden." }, { status: 401 });
  }
  if (!viewer.getsReminders || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ ok: false, error: "Keine Erinnerungen." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const id =
    body && typeof body === "object" && typeof (body as { id?: unknown }).id === "string"
      ? (body as { id: string }).id
      : "";

  const subscription = id
    ? await prisma.pushSubscription.findFirst({ where: { id, personId: viewer.personId } })
    : await prisma.pushSubscription.findFirst({
        where: { personId: viewer.personId },
        orderBy: { lastSeenAt: "desc" },
      });
  if (!subscription) {
    return Response.json({ ok: false, error: "Kein Abo auf diesem Gerät." }, { status: 404 });
  }

  const result = await sendTestPush(subscription.id);
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
