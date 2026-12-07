import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Konsolenhülle für Seiten, die einen eigenen Inhalt mitbringen (Figur,
 * Einstellungen, Pflegen): dieselbe Fläche und derselbe Zurück-Weg wie in
 * den Bereichen, aber ohne Kartenreihe und Hauptaktion.
 */
export default function ConsoleSubpage({ children }: { children: ReactNode }) {
  return (
    <div className="areapage">
      <header className="areapage__head">
        <Link className="areapage__back" href="/">
          <span aria-hidden>‹</span> Konsole
        </Link>
      </header>
      {children}
    </div>
  );
}
