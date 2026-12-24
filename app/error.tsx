"use client";

import { Fehler, PrimaerKnopf } from "@/components/ui/hb";

/** Fehlergrenze für die Konsole: Ursache ruhig nennen, „Nochmal“ lädt neu. */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const detail =
    "Die Seite konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.";
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "24px 16px",
        background: "#0b0d10",
        color: "#f2efe9",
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
    </main>
  );
}
