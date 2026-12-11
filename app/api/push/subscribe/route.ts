import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parsePushSubscription } from "@/lib/push/subscription";

export const dynamic = "force-dynamic";

/** Dieses Gerät für Erinnerungen anmelden. Familien only, nie Gäste. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Bitte zuerst anmelden." }, { status: 401 });
  }
  if (!viewer.getsReminders || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ ok: false, error: "Keine Erinnerungen." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const subscription = parsePushSubscription(body);
  if (!subscription) {
    return Response.json({ ok: false, error: "Ungültiges Push-Abo." }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 200) ?? null;
  const saved = await prisma.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    update: {
      p256dh: subscription.p256dh,
      auth: subscription.auth,
      personId: viewer.personId,
      userAgent,
      lastSeenAt: new Date(),
    },
    create: {
      endpoint: subscription.endpoint,
      p256dh: subscription.p256dh,
      auth: subscription.auth,
      personId: viewer.personId,
      userAgent,
    },
  });

  // Vorgabe-Einstellungen anlegen, falls die Person noch keine hat.
  await prisma.pushPref.upsert({
    where: { personId: viewer.personId },
    update: {},
    create: { personId: viewer.personId },
  });

  return Response.json({ ok: true, id: saved.id });
}
