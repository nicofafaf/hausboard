import { redirect } from "next/navigation";
import VerbindenPhone from "@/components/connect/VerbindenPhone";
import { getViewer } from "@/lib/auth";
import { getTvViewer } from "@/lib/tv/device";
import { normalizeConnectCode } from "@/lib/connect/code";
import { loadLoginPeople } from "@/lib/login/load";

export const dynamic = "force-dynamic";

export default async function VerbindenPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; getrennt?: string; beendet?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");
  // Ein Fernseher mit Geräte-Cookie (hausboard_tv) ist Gerät, nicht Bewohner.
  if (await getTvViewer()) redirect("/tv");

  const initialCode = normalizeConnectCode(params.code ?? "");
  const notice =
    params.beendet === "1"
      ? "Die Lobby ist beendet."
      : params.getrennt === "1"
        ? "Die Verbindung wurde gelöst."
        : null;
  const suggestions = (await loadLoginPeople().catch(() => [])).map((person) => person.name);

  return (
    <VerbindenPhone
      initialCode={initialCode}
      auto={initialCode.length === 4 && notice === null}
      notice={notice}
      askName={!viewer || viewer.kind === "guest"}
      canResume={viewer !== null}
      suggestions={suggestions}
    />
  );
}
