import Link from "next/link";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";

/**
 * Konsolenhülle für Seiten, die einen eigenen Inhalt mitbringen (Figur,
 * Einstellungen, Pflegen): dieselbe Fläche und derselbe Zurück-Weg wie in
 * den Bereichen, aber ohne Kartenreihe und Hauptaktion.
 */
export default async function ConsoleSubpage({ children }: { children: ReactNode }) {
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  return (
    <div className="areapage">
      <header className="areapage__head">
        <Link className="areapage__back" href="/">
          <span aria-hidden>‹</span> {t(sprache, "nav.konsole")}
        </Link>
      </header>
      {children}
    </div>
  );
}
