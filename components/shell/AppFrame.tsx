"use client";

import Link from "next/link";
import { useEffect } from "react";
import { applyRouteTags } from "@/lib/routeTags";
import { usePathname } from "next/navigation";
import type { Role, Viewer } from "@/lib/access";
import { NavLinks } from "@/components/ui/AppNav";
import AreaRail from "@/components/ui/AreaRail";
import AccountMenu from "@/components/ui/AccountMenu";
import LiveRefresher from "@/components/ui/LiveRefresher";
import HouseLight from "@/components/ui/HouseLight";
import EscapeToConsole from "@/components/shell/EscapeToConsole";
import { BrandLockup } from "@/components/brand";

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
  useEffect(() => {
    applyRouteTags(pathname);
  }, [pathname]);
  // Jede angemeldete Seite ist eine Bühne und bringt Kopf und Leiste selbst
  // mit. Nur der Anmelde-Bildschirm und die TV-Ansicht behalten die Hülle.
  const isStage =
    viewer !== null ||
    pathname === "/empfang" ||
    pathname === "/tv" ||
    pathname.startsWith("/tv/") ||
    pathname === "/familieparty/spiel" ||
    pathname.startsWith("/familieparty/spiel/") ||
    pathname.startsWith("/dev/wochenpack") ||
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
          <Link href="/" className="brand" aria-label="HausBoard – Startseite">
            <BrandLockup markSize={24} label="HausBoard" />
          </Link>
          <div className="topbar__end">
            <NavLinks role={role} />
            <AccountMenu viewer={viewer} />
          </div>
        </header>
        <AreaRail role={role} className="area-rail--shell" />
        <main>{children}</main>
        <LiveRefresher />
      </div>
    </>
  );
}
