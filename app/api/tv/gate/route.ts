import { getTvPageViewer } from "@/lib/auth";
import { createTvDevice } from "@/lib/tv/device";
import { countPairedRemotes, issuePairCode } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/**
 * Der erste Eindruck am TV: Ein frischer Fernseher bekommt hier leise eine
 * TV-Gerätesitzung und sofort einen fünfstelligen Kopplungscode. Eine bereits
 * angemeldete Familie darf diesen Weg nicht nutzen; der TV selbst schon.
 */
export async function POST() {
  const viewer = await getTvPageViewer();
  if (viewer && viewer.role !== "TV") {
    return Response.json({ error: "Den Kopplungscode darf nur der Fernseher holen. Öffne die Kopplung am TV." }, { status: 403 });
  }
  const tvViewer = viewer ?? (await createTvDevice());
  const pairedCount = await countPairedRemotes();
  if (pairedCount > 0) {
    return Response.json({ paired: true, pairedCount }, { headers: { "Cache-Control": "no-store" } });
  }
  const issued = await issuePairCode(tvViewer.personId);
  return Response.json(
    { paired: false, pairedCount, ...issued },
    { headers: { "Cache-Control": "no-store" } },
  );
}
