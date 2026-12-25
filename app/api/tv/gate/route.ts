import { getTvPageViewer } from "@/lib/auth";
import { createTvDevice } from "@/lib/tv/device";
import { countPairedRemotes, issuePairCode } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/**
 * Der erste Eindruck am TV: Ein frischer Fernseher bekommt hier leise eine
 * TV-Gerätesitzung und sofort einen fünfstelligen Kopplungscode. Auch ein
 * bereits gekoppelter TV holt hier einen frischen Code, damit ein zweites
 * Handy dazukommen kann. Eine angemeldete Familie darf diesen Weg nicht nutzen.
 */
export async function POST() {
  const viewer = await getTvPageViewer();
  if (viewer && viewer.role !== "TV") {
    return Response.json({ error: "Den Kopplungscode darf nur der Fernseher holen. Öffne die Kopplung am TV." }, { status: 403 });
  }
  const tvViewer = viewer ?? (await createTvDevice());
  const pairedCount = await countPairedRemotes();
  const issued = await issuePairCode(tvViewer.personId);
  return Response.json(
    { paired: pairedCount > 0, pairedCount, ...issued },
    { headers: { "Cache-Control": "no-store" } },
  );
}
