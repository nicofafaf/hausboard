"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role, Viewer } from "@/lib/access";
import { NavLinks, TabBar } from "@/components/ui/AppNav";
import AccountMenu from "@/components/ui/AccountMenu";
import InstallHint from "@/components/ui/InstallHint";
import LiveRefresher from "@/components/ui/LiveRefresher";
import HouseLight from "@/components/ui/HouseLight";
import EscapeToConsole from "@/components/shell/EscapeToConsole";

/**
 * Die HausBoard-Hülle bleibt für die Konsole. Die Spielbühne bekommt nur
 * `children`: kein Kopf, keine Navigation, kein Installationshinweis.
 */
export default function AppFrame({
  viewer,
  role,
  children,
}: {
  viewer: Viewer | null;
  role: Role | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  // Die Bühne bringt Kopf und Leiste selbst mit – auch auf ihren Unterseiten.
  const isStage =
    pathname === "/familieparty/spiel" ||
    pathname.startsWith("/familieparty/spiel/") ||
    pathname === "/bereich/spiele" ||
    pathname === "/dev/spiele" ||
    pathname.startsWith("/spiele/") ||
    pathname === "/figur";

  if (isStage) {
    return <>{children}</>;
  }

  return (
    <>
      <HouseLight />
      <EscapeToConsole />
      <div className="shell">
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand__mark" aria-hidden />
            HausBoard
          </Link>
          <div className="topbar__end">
            <NavLinks role={role} />
            <AccountMenu viewer={viewer} />
          </div>
        </header>
        <main>{children}</main>
        <footer className="footer">
          HausBoard · Nico, Selina &amp; Lukas · Aufgaben und Bereiche pflegst du selbst
        </footer>
        <TabBar role={role} />
        <InstallHint />
        <LiveRefresher />
      </div>
    </>
  );
}
