"use client";

/**
 * Z-05 Duell-Screen: zwei Porträts gegeneinander, Blitz in der Mitte,
 * VS-Zeichen. Nur CSS und SVG aus diesem Repo.
 */
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import styles from "./zustand.module.css";

export interface DuellSeite {
  name: string;
  seed?: string | null;
}

export function Z05Duell({
  links,
  rechts,
  runde,
  aktiv = true,
}: {
  links: DuellSeite;
  rechts: DuellSeite;
  runde?: string;
  aktiv?: boolean;
}) {
  return (
    <section
      className={`${styles.box} ${styles.duell}`}
      role="status"
      aria-live="polite"
      aria-label={`Duell: ${links.name} gegen ${rechts.name}`}
      data-screen="Z-05"
      data-aktiv={aktiv ? "1" : "0"}
    >
      <div className={`${styles.duell__seite} ${styles.duell__seiteLinks}`}>
        <div className={styles.duell__portrait}>
          {links.seed ? (
            <AvatarPortrait seed={links.seed} />
          ) : (
            <span className={styles.duell__monogram} aria-hidden="true">
              {links.name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <strong className={styles.duell__name}>{links.name}</strong>
      </div>
      <div className={styles.duell__mitte}>
        <svg
          className={styles.duell__blitz}
          viewBox="0 0 120 160"
          aria-hidden="true"
          fill="none"
        >
          <path
            d="M72 6 L28 88 H58 L46 154 L94 66 H64 Z"
            fill="#c9a227"
            stroke="#f2efe9"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        </svg>
        <span className={styles.duell__vs}>VS</span>
      </div>
      <div className={`${styles.duell__seite} ${styles.duell__seiteRechts}`}>
        <div className={styles.duell__portrait}>
          {rechts.seed ? (
            <AvatarPortrait seed={rechts.seed} />
          ) : (
            <span className={styles.duell__monogram} aria-hidden="true">
              {rechts.name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <strong className={styles.duell__name}>{rechts.name}</strong>
      </div>
      {runde ? <span className={styles.srOnly}>{runde}</span> : null}
    </section>
  );
}

export default Z05Duell;
