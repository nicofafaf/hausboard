import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveAbo } from "@/lib/push/abo";
import { parsePushSubscription } from "@/lib/push/subscription";

export const dynamic = "force-dynamic";

/** Dieses Gerät für Erinnerungen anmelden. Familien only, nie Gäste. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  if (!viewer.getsReminders || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ ok: false, error: "Erinnerungen sind aus. Ein Admin kann sie einschalten." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const subscription = parsePushSubscription(body);
  if (!subscription) {
    return Response.json({ ok: false, error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 200) ?? null;
  // Derselbe Endpunkt bleibt ein Abo – doppelt anmelden legt kein zweites an.
  const saved = await saveAbo(viewer.personId, subscription, userAgent);

  // Vorgabe-Einstellungen anlegen, falls die Person noch keine hat.
  await prisma.pushPref.upsert({
    where: { personId: viewer.personId },
    update: {},
    create: { personId: viewer.personId },
  });

  return Response.json({ ok: true, id: saved.id });
}
