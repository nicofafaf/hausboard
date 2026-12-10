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
  // Jede angemeldete Seite ist eine Bühne und bringt Kopf und Leiste selbst
  // mit. Nur der Anmelde-Bildschirm und die TV-Ansicht behalten die Hülle.
  const isStage =
    viewer !== null ||
    pathname === "/familieparty/spiel" ||
    pathname.startsWith("/familieparty/spiel/") ||
    pathname.startsWith("/spiele/");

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
        <TabBar role={role} />
        <InstallHint />
        <LiveRefresher />
      </div>
    </>
  );
}
