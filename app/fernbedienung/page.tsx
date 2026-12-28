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
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");

  if (viewer?.kind === "family") {
    const identity = { personId: viewer.personId, name: viewer.name, role: viewer.role };
    if (await remotePaired(identity, await readGuestControl())) redirect("/fernbedienung/steuern");
  }

  const code = normalizeConnectCode(params.code ?? "");
  return <TvKoppelPhone initialCode={code} />;
}
