"use client";

import { Fehler, PrimaerKnopf } from "@/components/ui/hb";

/** Letzte Fehlergrenze, falls schon die Hülle nicht laden konnte. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const detail = "Die Verbindung ist weg. Prüfe sie und versuche es erneut.";
  return (
    <html lang="de">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#0b0d10",
          color: "#f2efe9",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ width: "min(100%, 560px)" }}>
          <Fehler
            title="Das hat nicht geklappt."
            text={detail}
            action={
              <PrimaerKnopf type="button" onClick={() => reset()}>
                Erneut versuchen
              </PrimaerKnopf>
            }
          />
        </div>
      </body>
    </html>
  );
}
