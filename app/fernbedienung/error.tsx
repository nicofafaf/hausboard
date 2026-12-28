"use client";

import Link from "next/link";
import "./fernbedienung.css";

/**
 * Ruhiger Fehlerzustand der Fernbedienung: kein Absturz, keine leere Seite.
 * Auch ohne WebGL und ohne Netz bleibt hier ein klarer Weg zurück.
 */
export default function FernbedienungError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="fefehler" role="alert" data-fe-fehler>
      <p className="fefehler__brand">
        <span className="fefehler__mark" aria-hidden="true" />
        HAUSBOARD
      </p>
      <h1 className="fefehler__titel">Fernbedienung nicht erreichbar</h1>
      <p className="fefehler__text">
        Der TV antwortet gerade nicht. Versuche es in einem Moment noch einmal.
      </p>
      <div className="fefehler__aktionen">
        <button type="button" className="fefehler__knopf" onClick={() => reset()}>
          Nochmal versuchen
        </button>
        <Link className="fefehler__link" href="/fernbedienung">
          Neu verbinden
        </Link>
      </div>
    </main>
  );
}
