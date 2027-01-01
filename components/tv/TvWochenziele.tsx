"use client";

/**
 * W5 P6: Wochenziele am TV. Ruhige Balken je Person (Messing auf dunklem
 * Track), Schrift ab 28 px, kein Scrollen, kein Leuchtschein. Zurück per
 * Esc/Backspace über den gemeinsamen Rückweg der TV-Seiten.
 */
import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import WochenzielBalken from "@/components/haushalt/WochenzielBalken";
import "./tv-wochenziele.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface TvWochenzielZeile {
  id: string;
  name: string;
  ziel: number;
  geschafft: number;
  prozent: number;
  text: string;
}

export default function TvWochenziele({ zeilen }: { zeilen: TvWochenzielZeile[] }) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const zurueckRef = useRef<HTMLAnchorElement | null>(null);

  const zurueck = useCallback(() => {
    try {
      if (window.history.length > 1) {
        router.back();
        return;
      }
    } catch {
      // Ohne Verlauf ruhig zum Start.
    }
    router.push("/tv");
  }, [router]);

  useEffect(() => {
    zurueckRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main
      className="tvwz"
      data-tv-wochenziele
      aria-label={s("Wochenziel")}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" ||
          event.key === "Backspace" ||
          event.key === "GoBack" ||
          event.key === "BrowserBack" ||
          event.key === "XF86Back"
        ) {
          event.preventDefault();
          zurueck();
        }
      }}
    >
      <header className="tvwz__kopf">
        <p className="tvwz__marke">HausBoard</p>
        <h1 className="tvwz__titel">{s("Wochenziel")}</h1>
        <p className="tvwz__text">{s("Diese Woche")}</p>
      </header>

      {zeilen.length === 0 ? (
        <p className="tvwz__leer" data-tv-wochenziel-leer>
          {s("Kein Ziel gesetzt.")}
        </p>
      ) : (
        <ul className="tvwz__liste" role="list">
          {zeilen.map((zeile) => (
            <li key={zeile.id} className="tvwz__zeile" data-tv-wochenziel-person={zeile.id}>
              <WochenzielBalken ziel={zeile.ziel} geschafft={zeile.geschafft} name={zeile.name} gross />
            </li>
          ))}
        </ul>
      )}

      <Link ref={zurueckRef} className="tvwz__zurueck" href="/tv" data-tv-wochenziel-zurueck>
        {s("Zurück")}
      </Link>
    </main>
  );
}
