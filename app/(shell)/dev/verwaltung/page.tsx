import Link from "next/link";
import { notFound } from "next/navigation";
import QuickCode from "@/components/admin/QuickCode";
import Stage from "@/components/shell/Stage";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import JoinQr from "@/components/ui/JoinQr";
import { adminStageCards } from "@/lib/shell/adminStage";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Einrichten-Bühne ohne Anmeldung, damit das Bild
 * prüfbar ist. Die Personen sind Beispielwerte, keine echten Hausdaten.
 * `?leer=1` zeigt den Fall ohne Gast-Code und ohne fehlenden Code.
 */
export default async function DevAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const empty = params.leer === "1";
  const now = Date.now();

  const people = [
    {
      id: "p1",
      name: "Nico",
      role: "ADMIN",
      active: true,
      codeSetAt: new Date(now - 3 * 86_400_000).toISOString(),
      avatarSeed: "1-2-3-4-5-6-7-8",
    },
    {
      id: "p2",
      name: "Selina",
      role: "FAMILY",
      active: true,
      codeSetAt: new Date(now - 2 * 86_400_000).toISOString(),
      avatarSeed: "2-3-4-5-6-7-8-1",
    },
    {
      id: "p3",
      name: "Lukas",
      role: "FAMILY",
      active: true,
      codeSetAt: empty ? new Date(now - 86_400_000).toISOString() : null,
      avatarSeed: "3-4-5-6-7-8-1-2",
    },
  ];

  const guest = empty ? null : { expiresAt: new Date(now + 4 * 3_600_000).toISOString() };
  const cards = adminStageCards({ people, guest, guestSessions: 2, admin: true });

  const mainAction = guest ? (
    <QuickCode mode="guest" />
  ) : (
    <Link className="stage__cta" href="/verwaltung">
      Familie öffnen
    </Link>
  );

  return (
    <Stage
      title="Einrichten"
      context={<p className="stage__day">Nico · Admin</p>}
      cards={cards}
      nav={AREA_NAV}
      activeHref="/bereich/verwaltung"
      bodies={{
        "admin-games": (
          <div className="stage-join">
            <JoinQr size={100} />
            <JoinCodeForm />
          </div>
        ),
        "admin-devices": (
          <div className="stage-links">
            <Link href="/einstellungen">Dieses Gerät einrichten</Link>
          </div>
        ),
      }}
      actions={{ "admin-main": mainAction }}
    />
  );
}
