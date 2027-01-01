import { redirect } from "next/navigation";
import VerbindenPhone from "@/components/connect/VerbindenPhone";
import { getViewer } from "@/lib/auth";
import { getTvViewer } from "@/lib/tv/device";
import { normalizeConnectCode } from "@/lib/connect/code";
import { loadLoginPeople } from "@/lib/login/load";
import { sFuer } from "@/lib/i18n/ui";
import { holeSprache } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";

export default async function VerbindenPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; getrennt?: string; beendet?: string; gast?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  const initialCode = normalizeConnectCode(params.code ?? "");
  const hasCode = initialCode.length === 4;
  const hasNotice = params.beendet === "1" || params.getrennt === "1";
  // Ein QR-Code führt auch von einem Gerät mit TV-Cookie (z. B. dem Test-Handy)
  // direkt ins Spiel. Und die klare Meldung „Lobby beendet“ / „Verbindung
  // gelöst“ muss das Handy auch mit TV-Cookie sehen. Nur ohne Code und ohne
  // Meldung ist /verbinden die Fernseher-Seite.
  if (!hasCode && !hasNotice) {
    if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");
    // Ein Fernseher mit Geräte-Cookie (hausboard_tv) ist Gerät, nicht Bewohner.
    if (await getTvViewer()) redirect("/tv");
  }

  const sprache = await holeSprache();
  const s = sFuer(sprache);
  const notice =
    params.beendet === "1"
      ? s("Die Lobby ist beendet.")
      : params.getrennt === "1"
        ? s("Die Verbindung wurde gelöst.")
        : null;
  const suggestions = (await loadLoginPeople().catch(() => [])).map((person) => person.name);

  return (
    <VerbindenPhone
      initialCode={initialCode}
      auto={initialCode.length === 4 && notice === null}
      qrGast={params.gast === "1"}
      notice={notice}
      askName={!viewer || viewer.kind === "guest" || viewer.role === "TV"}
      canResume={viewer !== null}
      suggestions={suggestions}
    />
  );
}
