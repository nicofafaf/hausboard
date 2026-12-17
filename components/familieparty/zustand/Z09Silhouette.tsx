"use client";

/**
 * Z-09 Fehler-/Fallback-Silhouetten: Figur, Würfel und Taler als eigene
 * SVGs, wenn ein 3D-Modell nicht geladen werden kann. Das Spiel läuft weiter.
 */
import styles from "./zustand.module.css";

export type SilhouetteArt = "figur" | "wuerfel" | "taler";

export const SILHOUETTEN: Record<SilhouetteArt, { src: string; label: string }> = {
  figur: { src: "/assets/familieparty/zustand/silh-figur.svg", label: "Figur" },
  wuerfel: { src: "/assets/familieparty/zustand/silh-wuerfel.svg", label: "Würfel" },
  taler: { src: "/assets/familieparty/zustand/silh-taler.svg", label: "Taler" },
};

export function Z09Silhouette({
  arten = ["figur", "wuerfel", "taler"],
  hinweis = "Modell nicht geladen · Ersatzbild aktiv",
}: {
  arten?: SilhouetteArt[];
  hinweis?: string;
}) {
  return (
    <section className={`${styles.box} ${styles.silhouette}`} data-screen="Z-09" aria-label={`Ersatzbilder: ${arten.map((art) => SILHOUETTEN[art].label).join(", ")}`}>
      <p className={styles.silhouette__kicker}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SILHOUETTEN.figur.src} alt="" width={256} height={256} />
        {hinweis}
      </p>
      <div className={styles.silhouette__reihe}>
        {arten.map((art) => (
          <div key={art} className={styles.silhouette__label}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.silhouette__bild}
              src={SILHOUETTEN[art].src}
              alt={SILHOUETTEN[art].label}
              width={256}
              height={256}
            />
            <strong>{SILHOUETTEN[art].label}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default Z09Silhouette;
