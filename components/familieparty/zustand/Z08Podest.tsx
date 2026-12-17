"use client";

/**
 * Z-08 Sieger-Podest: 3D-Podest mit feiernden Figuren, Thron in Messing
 * für Platz 1 und Plätze 1 bis 4. Kein Konfetti, keine Foto-Kulisse.
 */
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import styles from "./zustand.module.css";

export interface PodestZeile {
  playerId: string;
  name: string;
  place: number;
  finalPoints: number;
  coins: number;
  stars: number;
  seed?: string;
}

export function Z08Podest({
  rows,
  loesung,
}: {
  rows: readonly PodestZeile[];
  loesung?: string;
}) {
  const platzierung = [2, 1, 3, 4]
    .map((place) => rows.find((row) => row.place === place))
    .filter((row): row is PodestZeile => Boolean(row));
  // Falls nur drei Plätze belegt sind, bleibt der vierte Platz eine leere Stufe.
  const vier = [2, 1, 3, 4].map((place) => rows.find((row) => row.place === place) ?? null);
  const sieger = rows.find((row) => row.place === 1);
  const seedOf = (row: PodestZeile) => row.seed ?? `fp-k-${row.playerId}`;

  return (
    <section className={`${styles.box} ${styles.podest}`} data-screen="Z-08" aria-label="Sieger-Podest mit vier Plätzen">
      <div className={styles.podest__kopf}>
        <p className={styles.kicker}>Siegerehrung · Schleuse Horkheim</p>
        <h2 className={styles.podest__titel}>
          {sieger ? `${sieger.name} gewinnt` : "Kein Sieger"}
        </h2>
        {loesung ? <p>{loesung}</p> : null}
      </div>
      <div className={styles.podest__buehne}>
        <div className={styles.podest__3d}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={styles.podest__thron}
            src="/assets/familieparty/zustand/thron-messing.svg"
            alt=""
            width={256}
            height={256}
          />
          <Avatar3dStage
            className={`${styles.podest__3dlayer} ${styles.podest__feier}`}
            layout="podium"
            label={`Podium mit ${platzierung.length} Figuren`}
            figures={platzierung.map((row) => ({
              id: row.playerId,
              seed: seedOf(row),
              clip: "cheer" as const,
              place: Math.max(0, row.place - 1),
            }))}
            fallback={
              <ul
                className={styles.silhouette__reihe}
                style={{ listStyle: "none", padding: 16, margin: 0 }}
                aria-hidden="true"
              >
                {platzierung.map((row) => (
                  <li key={row.playerId} className={styles.duell__portrait}>
                    <AvatarPortrait seed={seedOf(row)} />
                  </li>
                ))}
              </ul>
            }
          />
        </div>
        <ol className={styles.podest__stufen} aria-label="Plätze 1 bis 4">
          {vier.map((row, index) => {
            const place = [2, 1, 3, 4][index];
            const klasse = place === 1 ? "isErster" : place === 2 ? "isZweiter" : place === 3 ? "isDritter" : "isVierter";
            return (
              <li
                key={place}
                className={`${styles.podest__platz} ${styles[klasse]}`}
                aria-label={row ? `Platz ${place}: ${row.name}` : `Platz ${place}: frei`}
              >
                <span className={styles.podest__rang}>{place}.</span>
                <strong className={styles.podest__name}>{row?.name ?? "Frei"}</strong>
                {row ? (
                  <>
                    <span className={styles.podest__wert}>
                      <strong>{row.finalPoints}</strong> {row.finalPoints === 1 ? "Punkt" : "Punkte"}
                    </span>
                    <span className={styles.podest__wert}>{row.coins} Taler</span>
                    <span className={styles.podest__wert}>
                      {row.stars} {row.stars === 1 ? "Stern" : "Sterne"}
                    </span>
                  </>
                ) : (
                  <span className={styles.podest__wert}>nicht belegt</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export default Z08Podest;
