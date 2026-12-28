import type { Metadata } from "next";
import { redirect } from "next/navigation";
import TvKoppelPhone from "@/components/tv/TvKoppelPhone";
import { getViewer } from "@/lib/auth";
import { normalizeConnectCode } from "@/lib/connect/code";
import { readGuestControl, remotePaired } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fernbedienung · HausBoard" };

/**
 * Fernbedienung am Handy: ein Feld für den 4-stelligen Code, der am TV unter
 * /tv/koppeln steht. Ist dieses Handy schon gekoppelt, geht es sofort zur
 * Fernbedienung. Der alte Umweg über /koppeln leitet hierher um.
 */
export default async function FernbedienungPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; testfehler?: string }>;
}) {
  const params = await searchParams;
  // Nur im Prüflauf: HAUSBOARD_FERNBED_TESTFEHLER=1 erzwingt mit ?testfehler=1
  // einen echten Laufzeitfehler, damit der Fehlerzustand belegt werden kann.
  // Ohne diese Umgebungsvariable bleibt der Parameter wirkungslos.
  if (process.env.HAUSBOARD_FERNBED_TESTFEHLER === "1" && params.testfehler === "1") {
    throw new Error("Testfehler Fernbedienung");
  }
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");

  if (viewer?.kind === "family") {
    const identity = { personId: viewer.personId, name: viewer.name, role: viewer.role };
    if (await remotePaired(identity, await readGuestControl())) redirect("/fernbedienung/steuern");
  }

  const code = normalizeConnectCode(params.code ?? "");
  return <TvKoppelPhone initialCode={code} />;
}
