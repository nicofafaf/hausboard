import { isAdmin } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendToAbo } from "@/lib/push/abo";

export const dynamic = "force-dynamic";

/**
 * Testnachricht an die eigene Person: nur der Admin, nur die eigenen Geräte.
 * Ergebnis und Fehler bleiben ehrlich.
 */
export async function POST() {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return Response.json({ ok: false, error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  if (!isAdmin(viewer)) {
    return Response.json({ ok: false, error: "Das darf nur der Admin. Frag eine Admin-Person." }, { status: 403 });
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { personId: viewer.personId },
  });
  if (subscriptions.length === 0) {
    return Response.json({ ok: false, error: "Dieses Gerät hat kein Abo. Richte Erinnerungen neu ein." }, { status: 404 });
  }

  const draft = {
    kind: "tasks" as const,
    title: "HausBoard",
    body: "Testmeldung",
    tag: `hb-test-${Date.now()}`,
    url: "/abend",
  };

  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  for (const subscription of subscriptions) {
    const result = await sendToAbo(subscription, draft);
    if (result.ok) sent += 1;
    else {
      failed += 1;
      lastError = result.error;
    }
  }

  return Response.json(
    { ok: sent > 0, sent, failed, error: sent > 0 ? undefined : lastError ?? "Zustellung fehlgeschlagen." },
    { status: sent > 0 ? 200 : 502 },
  );
}
