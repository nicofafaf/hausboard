import Link from "next/link";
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
        {params.fehler === "bestaetigung" ? (
          <p className="notice" role="alert">
            Bitte genau ZURÜCKSETZEN eintippen.
          </p>
        ) : null}
        {params.fehler === "sicherung" ? (
          <p className="notice" role="alert">
            Die Sicherung vor dem Löschen hat nicht geklappt. Es wurde nichts gelöscht.
          </p>
        ) : null}
        {params.fehler === "loeschen" ? (
          <p className="notice" role="alert">
            Das Löschen hat nicht geklappt. Die Sicherung liegt im Sicherungsordner.
          </p>
        ) : null}
        {params.fehler === "bereich" ? (
          <p className="notice" role="alert">
            Unbekannter Bereich.
          </p>
        ) : null}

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
          <Link href="/einstellungen">Zurück zu den Einstellungen</Link>
        </p>
      </div>
    </DetailPage>
  );
}
