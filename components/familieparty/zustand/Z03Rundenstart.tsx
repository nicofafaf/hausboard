"use client";

/**
 * Z-03 Runden-Start: animierte Karte „Runde 3 von 12“ in der Farbe des
 * Viertels. Steht rund zwei Sekunden, dann übernimmt die Bühne.
 */
import type { CSSProperties } from "react";
import styles from "./zustand.module.css";

/** Farben der fünf Viertel aus der Palette der Art Bible. */
export const VIERTEL_FARBEN: Record<string, string> = {
  "neckarsulm-mitte": "#17414b",
  "neckarsulm-sued": "#6b7a4b",
  heilbronn: "#7a2b3a",
  boeckingen: "#5b6b78",
  horkheim: "#b4553f",
};

export function viertelFarbe(id: string | null | undefined): string {
  return (id && VIERTEL_FARBEN[id]) || "#c9a227";
}

export function Z03Rundenstart({
  runde,
  gesamt,
  viertel = "Neckarsulm Mitte",
  viertelId,
  farbe,
  hinweis,
}: {
  runde: number;
  gesamt: number;
  viertel?: string;
  viertelId?: string | null;
  farbe?: string;
  hinweis?: string;
}) {
  const ton = farbe ?? viertelFarbe(viertelId);
  return (
    <div
      className={`${styles.box} ${styles.rundenstart}`}
      role="status"
      aria-live="polite"
      aria-label={`Runde ${runde} von ${gesamt}, ${viertel}`}
      data-screen="Z-03"
    >
      <article
        className={styles.rundenkarte}
        style={{ ["--viertel-farbe" as string]: ton } as CSSProperties}
      >
        <span className={styles.rundenkarte__streifen} aria-hidden="true" />
        <p className={styles.kicker}>Rundwechsel</p>
        <p className={styles.rundenkarte__viertel}>
          <span className={styles.rundenkarte__punkt} aria-hidden="true" />
          {viertel}
        </p>
        <h2 className={styles.rundenkarte__titel}>
          Runde <strong>{runde}</strong> von {gesamt}
        </h2>
        {hinweis ? <p className={styles.rundenkarte__viertel}>{hinweis}</p> : null}
        <div className={styles.rundenkarte__balken} aria-hidden="true">
          <span />
        </div>
      </article>
    </div>
  );
}

export default Z03Rundenstart;
