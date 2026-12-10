import Link from "next/link";
import QuickCode from "@/components/admin/QuickCode";
import Stage from "@/components/shell/Stage";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import JoinQr from "@/components/ui/JoinQr";
import { isAdmin } from "@/lib/access";
import { requireFamily } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listPeople } from "@/lib/repo";
import { adminStageCards } from "@/lib/shell/adminStage";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einrichten · HausBoard" };

/**
 * Einrichten als Bühne: die eine Sache, die gerade wichtig ist, und daneben
 * Familie, Spiele, Geräte und Einstellungen. Codes erscheinen erst, wenn
 * jemand sie ausdrücklich aufdeckt.
 */
export default async function AdminStagePage() {
  const viewer = await requireFamily();
  const admin = isAdmin(viewer);
  const people = await listPeople();

  const [guest, guestSessions] = admin
    ? await Promise.all([
        prisma.guestCode.findFirst({
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.session.count({ where: { role: "GUEST", expiresAt: { gt: new Date() } } }),
      ])
    : [null, 0];

  const cards = adminStageCards({
    people: people.map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      active: person.active,
      codeSetAt: person.codeSetAt ? person.codeSetAt.toISOString() : null,
      avatarSeed: person.avatarSeed ?? null,
    })),
    guest: guest ? { expiresAt: guest.expiresAt.toISOString() } : null,
    guestSessions,
    admin,
  });

  const family = people.filter((person) => person.active && person.role !== "GUEST");
  const missing = family.find((person) => !person.codeSetAt) ?? null;

  const mainAction = !admin ? (
    <Link className="stage__cta" href="/verwaltung">
      Familie öffnen
    </Link>
  ) : guest ? (
    <QuickCode mode="guest" />
  ) : missing ? (
    <QuickCode mode="person" personId={missing.id} personName={missing.name} />
  ) : (
    <Link className="stage__cta" href="/verwaltung">
      Familie öffnen
    </Link>
  );

  return (
    <Stage
      title="Einrichten"
      context={
        <p className="stage__day">
          {viewer.name} · {admin ? "Admin" : "Familie"}
        </p>
      }
      cards={cards}
      nav={AREA_NAV}
      activeHref="/bereich/verwaltung"
      bodies={{
        "admin-games": (
          <div className="stage-join">
            <JoinQr size={130} />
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
