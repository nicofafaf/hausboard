"use client";

/**
 * Z-01 Ladebild: Keyart heller beschnitten, Ladebalken in Messing,
 * Figur als Laufrad. Ersetzt Text und Balken an jeder Ladestelle.
 */
import styles from "./zustand.module.css";

export function Z01Laden({
  fortschritt = 64,
  text = "Die Stadtkarte wird geladen.",
  titel = "FamilieParty",
}: {
  /** 0 bis 100. */
  fortschritt?: number;
  text?: string;
  titel?: string;
}) {
  const wert = Math.max(0, Math.min(100, Math.round(fortschritt)));
  return (
    <section
      className={`${styles.screen} ${styles.laden}`}
      role="status"
      aria-live="polite"
      aria-label={`${titel}: ${text}`}
      data-screen="Z-01"
    >
      <div className={styles.laden__bg} aria-hidden="true" />
      <div className={styles.laden__shade} aria-hidden="true" />
      <div className={styles.laden__text}>
        <p className={styles.kicker}>HausBoard · Partyspiel</p>
        <h1 className={styles.laden__titel}>{titel}</h1>
        <p>{text}</p>
        <div
          className={styles.laden__spur}
          role="progressbar"
          aria-label="Ladevorgang"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={wert}
        >
          <span className={styles.laden__fuell} style={{ ["--ladung" as string]: `${wert}%` }} />
        </div>
        <p className={styles.kicker}>{wert} % geladen</p>
      </div>
      <div className={styles.laden__rad} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.laden__radBild}
          src="/assets/familieparty/zustand/figur-laufrad.svg"
          alt=""
          width={256}
          height={256}
        />
      </div>
    </section>
  );
}

export default Z01Laden;
