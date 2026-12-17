"use client";

/**
 * Z-10 Spiel-Erklärung: zwei Sekunden Bewegtbild vor jedem Minispiel am TV.
 * Jedes Spiel nutzt sein vorhandenes Kartenmotiv oder Bild und bewegt es in
 * der Sprache der Art Bible: ruhig, messingfarben, ohne Effekthascherei.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import styles from "./zustand.module.css";

const VORHANDEN: Record<string, string> = {
  schleusenwaerter: "/assets/familieparty/cards/uebung-schleusenwaerter.svg",
  glockentakt: "/assets/familieparty/cards/uebung-glockentakt.svg",
  basstakt: "/assets/familieparty/cards/uebung-basstakt.svg",
  blitzduell: "/assets/familieparty/cards/uebung-blitzduell.svg",
  blindstopp: "/assets/familieparty/cards/uebung-blindstopp.svg",
  zahlenjagd: "/assets/familieparty/cards/uebung-zahlenjagd.svg",
  merkfolge: "/assets/familieparty/cards/uebung-merkfolge.svg",
  spurfolge: "/assets/familieparty/icons/karten/karte-23.svg",
  gleichklang: "/assets/familieparty/icons/karten/karte-24.svg",
  halteband: "/assets/familieparty/icons/karten/karte-25.svg",
  signalwechsel: "/assets/familieparty/icons/karten/karte-26.svg",
  saatkorb: "/assets/familieparty/icons/karten/karte-27.svg",
  rennen: "/assets/familieparty/cards/rennen-hafenlauf.svg",
};

/** Eigene Kartennummer 1 bis 30, fest je Spielkennung. */
export function spielMotiv(gameId: string): string {
  if (VORHANDEN[gameId]) return VORHANDEN[gameId];
  if (gameId.startsWith("rennen")) return VORHANDEN.rennen;
  let summe = 0;
  for (const zeichen of gameId) summe = (summe * 31 + zeichen.charCodeAt(0)) % 2300;
  const nummer = (summe % 30) + 1;
  return `/assets/familieparty/icons/karten/karte-${String(nummer).padStart(2, "0")}.svg`;
}

const SAETZE: Record<string, string> = {
  schleusenwaerter: "Drei Schleusungen. Die Summe der Abweichung entscheidet über die Punkte.",
  glockentakt: "Sechzehn Schläge im Muster. Perfekte und gute Schläge bringen Punkte.",
  basstakt: "Schläge ruhig halten. Wer im Takt bleibt, sammelt Punkte.",
  blitzduell: "Wer zuerst zwei Runden holt, gewinnt. Ein Fehlstart kostet die Runde.",
  blindstopp: "Ohne Uhr auf fünf Sekunden stoppen. Näher dran bringt Punkte.",
  spurfolge: "Folge der Spur Feld für Feld. Jeder richtige Schritt bringt Punkte.",
  gleichklang: "Fünf Runden gemeinsam. Trefft ihr dieselbe Wahl, gibt es Punkte.",
  halteband: "Bleib im Band, solange es wandert. Gehaltene Zeit bringt Punkte.",
  signalwechsel: "Das Zeichen wechselt. Antworte schnell und richtig für Punkte.",
  saatkorb: "Fang die guten Körner. Jedes Korn bringt Punkte.",
};

export function Z10SpielErklaerung({
  gameId,
  titel,
  text,
  aktiv = true,
  dauerMs = 2000,
  onEnde,
}: {
  gameId: string;
  titel: string;
  text?: string;
  aktiv?: boolean;
  dauerMs?: number;
  onEnde?: () => void;
}) {
  const endeRef = useRef(onEnde);
  endeRef.current = onEnde;
  useEffect(() => {
    if (!aktiv) return;
    const timer = window.setTimeout(() => endeRef.current?.(), dauerMs);
    return () => window.clearTimeout(timer);
  }, [aktiv, dauerMs, gameId]);

  if (!aktiv) return null;
  const motiv = spielMotiv(gameId);
  const satz = text ?? SAETZE[gameId] ?? "Gleich am Handy mitspielen. Jede richtige Aktion bringt Punkte.";
  return (
    <section
      className={styles.erklaerung}
      role="status"
      aria-live="polite"
      aria-label={`So geht ${titel}: ${satz}`}
      data-screen="Z-10"
      data-game={gameId}
      data-dauer={dauerMs}
      style={{ ["--dauer" as string]: `${dauerMs}ms` } as CSSProperties}
    >
      <div className={styles.erklaerung__text}>
        <p className={styles.erklaerung__kicker}>So geht · {titel}</p>
        <h2 className={styles.erklaerung__titel}>{titel}</h2>
        <p className={styles.erklaerung__satz}>{satz}</p>
        <div className={styles.erklaerung__balken} aria-hidden="true">
          <span />
        </div>
      </div>
      <div className={styles.erklaerung__buehne}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.erklaerung__motiv}
          src={motiv}
          alt=""
          width={750}
          height={1000}
        />
        <span className={styles.erklaerung__spur} aria-hidden="true" />
      </div>
    </section>
  );
}

export default Z10SpielErklaerung;
