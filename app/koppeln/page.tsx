import type { Metadata } from "next";
import { redirect } from "next/navigation";
import TvKoppelPhone from "@/components/tv/TvKoppelPhone";
import { getViewer } from "@/lib/auth";
import { normalizePairCode } from "@/lib/tv/remote";
import { readGuestControl, remotePaired } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "TV koppeln · HausBoard" };

/**
 * Koppeln am Handy: Der QR-Code am TV öffnet diese Seite mit ?code=…; der
 * Code lässt sich auch eintippen. Nach der Anmeldung (Face ID oder PIN) wird
 * bestätigt. Ist das Handy schon gekoppelt, geht es sofort zur Fernbedienung.
 */
export default async function KoppelnPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = normalizePairCode(params.code ?? "");
  const viewer = await getViewer();

  if (!viewer) {
    return <TvKoppelPhone step="login" initialCode={code} />;
  }
  if (viewer.kind !== "family" || viewer.role === "TV") {
    redirect("/");
  }

  const identity = { personId: viewer.personId, name: viewer.name, role: viewer.role };
  const guestControl = await readGuestControl();
  if (await remotePaired(identity, guestControl)) {
    redirect("/fernbedienung/steuern");
  }

  return <TvKoppelPhone step="confirm" initialCode={code} name={viewer.name} />;
}
