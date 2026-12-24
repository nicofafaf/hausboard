import { Fehler, Icon, SekundaerKnopf } from "@/components/ui/hb";
import DetailPage from "@/components/shell/DetailPage";
import ResetCard from "@/components/reset/ResetCard";
import SecurityGate from "@/components/settings/SecurityGate";
import { requireAdminPage } from "@/lib/auth";
import { runResetAction } from "@/lib/reset/actions";
import { RESET_SCOPES, formatResetCounts } from "@/lib/reset/scopes";
import { countResetScope } from "@/lib/reset/service";
import { AREA_NAV } from "@/lib/shell/nav";
import { isSecurityUnlocked } from "@/lib/security/phrase";
import { securityPhraseStatus } from "@/lib/security/store";
import "./zuruecksetzen.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Zurücksetzen · HausBoard" };

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await requireAdminPage();
  const params = await searchParams;
  const [phraseStatus, unlocked] = await Promise.all([
    securityPhraseStatus(viewer.personId),
    isSecurityUnlocked(viewer.personId),
  ]);
  const counts = await Promise.all(
    RESET_SCOPES.map(async (scope) => formatResetCounts(await countResetScope(scope.id))),
  );

  return (
    <DetailPage
      title="Zurücksetzen"
      nav={AREA_NAV}
      activeHref="/einstellungen"
      back={{ href: "/einstellungen", label: "Einstellungen" }}
    >
      <div className="settings resetpage">
        {!unlocked ? <SecurityGate hasPhrase={phraseStatus.hasPhrase} /> : null}
        {params.fehler === "bestaetigung" ? <Fehler title="Tippe ZURÜCKSETZEN ein, um alles zu löschen." /> : null}
        {params.fehler === "sicherung" ? <Fehler title="Die Sicherung vor dem Löschen hat nicht geklappt." text="Es wurde nichts gelöscht." /> : null}
        {params.fehler === "loeschen" ? <Fehler title="Das Löschen hat nicht geklappt." text="Die Sicherung liegt im Sicherungsordner." /> : null}
        {params.fehler === "bereich" ? <Fehler title="Unbekannter Bereich." /> : null}

        <p className="resetpage__lead">
          Jede Aktion sichert vorher die Datenbank. Danach geht es zurück zur Startseite.
        </p>

        {RESET_SCOPES.map((scope, index) => (
          <ResetCard
            key={scope.id}
            scope={scope}
            counts={counts[index]}
            action={runResetAction}
          />
        ))}

        <p className="resetpage__back">
          <SekundaerKnopf href="/einstellungen"><Icon name="chevron-left" size={18} /> Zurück zu den Einstellungen</SekundaerKnopf>
        </p>
      </div>
    </DetailPage>
  );
}
