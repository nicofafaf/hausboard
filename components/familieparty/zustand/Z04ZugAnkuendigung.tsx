"use client";

/**
 * Z-04 Zug-Ankündigung: Figur rückt ins Bild, Namenszug in Messing,
 * Zugrichtung als eigene SVG-Pfeile.
 */
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import styles from "./zustand.module.css";

export type ZugRichtung = "rechts" | "links" | "vor";

const PFEIL: Record<ZugRichtung, string> = {
  rechts: "/assets/familieparty/zustand/pfeil-rechts.svg",
  links: "/assets/familieparty/zustand/pfeil-links.svg",
  vor: "/assets/familieparty/zustand/pfeil-vor.svg",
};

const RICHTUNG_TEXT: Record<ZugRichtung, string> = {
  rechts: "vorwärts",
  links: "zurück",
  vor: "geradeaus",
};

export function Z04ZugAnkuendigung({
  name,
  schritte,
  richtung = "rechts",
  seed = null,
  aktiv = true,
}: {
  name: string;
  schritte: number;
  richtung?: ZugRichtung;
  seed?: string | null;
  aktiv?: boolean;
}) {
  const pfeile = Math.min(3, Math.max(1, Math.ceil(schritte / 2)));
  return (
    <div
      className={`${styles.box} ${styles.zugankuendigung}`}
      role="status"
      aria-live="polite"
      aria-label={`${name} ist dran: ${schritte} ${schritte === 1 ? "Feld" : "Felder"} ${RICHTUNG_TEXT[richtung]}`}
      data-screen="Z-04"
      data-aktiv={aktiv ? "1" : "0"}
    >
      <div className={styles.zugankuendigung__figur}>
        {seed ? (
          <AvatarPortrait seed={seed} />
        ) : (
          <span className={styles.zugankuendigung__monogram} aria-hidden="true">
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>
      <div>
        <p className={styles.zugankuendigung__name}>{name}</p>
        <p className={styles.zugankuendigung__zeile}>
          zieht <strong>{schritte}</strong> {schritte === 1 ? "Feld" : "Felder"} ·{" "}
          {RICHTUNG_TEXT[richtung]}
        </p>
      </div>
      <div className={styles.zugankuendigung__pfeile} aria-hidden="true">
        {Array.from({ length: pfeile }, (_, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={index}
            className={styles.zugankuendigung__pfeil}
            src={PFEIL[richtung]}
            alt=""
            width={256}
            height={256}
          />
        ))}
      </div>
    </div>
  );
}

export default Z04ZugAnkuendigung;
