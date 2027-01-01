/**
 * Eine Karte aus `public/assets/familieparty/cards/<id>.svg` als Anzeige.
 *
 * Vier Zonen wie in der Datei: Motiv, Titel, Wirkung, Wert. Der Typ steht
 * zusätzlich als Text (`cardTypeLabel`) und über `data-type` am Rahmen; die
 * Unterscheidung hängt also nicht an der Farbe. `faceDown` zeigt den
 * Kartenrücken aus `card-back.jpg` mit `card-back-frame.svg` darüber.
 */
import type { CSSProperties } from "react";
import {
  cardById,
  cardImage,
  cardTypeLabel,
  cardValueLabel,
  cardAriaLabel,
  type FamiliePartyCard,
} from "@/lib/familieparty/cards";
import { FP_PALETTE, FP_PHOTOS } from "@/lib/familieparty/design";
import styles from "./familiepartyCards.module.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const themeVars = {
  "--fpc-ink": FP_PALETTE.ink,
  "--fpc-card": FP_PALETTE.inkCard,
  "--fpc-brass": FP_PALETTE.brass,
  "--fpc-brass-deep": FP_PALETTE.brassDeep,
  "--fpc-cream": FP_PALETTE.cream,
  "--fpc-muted": FP_PALETTE.creamMuted,
} as CSSProperties;

interface CardProps {
  /** Fehlt nur bei einer verdeckten Karte, die keine Vorderseite braucht. */
  cardId?: string;
  /** Verdeckt: Rückseite mit Rahmen-Overlay statt Motiv. */
  faceDown?: boolean;
  /** `tv` = Bühne, `phone` = große Karte am Handy. */
  size?: "tv" | "phone";
  className?: string;
}

export default function FamiliePartyCard({ cardId, faceDown = false, size = "tv", className }: CardProps) {
  const s = sFuer(useSprache());
  const card: FamiliePartyCard | null = cardId ? cardById(cardId) : null;
  if (!faceDown && !card) return null;

  const classes = [styles.card, size === "phone" ? styles.cardPhone : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  if (faceDown) {
    return (
      <figure
        className={`${classes} ${styles.cardDown}`}
        style={themeVars}
        data-card-id={card?.id ?? "rueckseite"}
      >
        <span className={styles.screenReader}>{s("Verdeckte Karte aus dem FamilieParty-Satz")}</span>
        <span className={styles.back} aria-hidden="true">
          <img className={styles.backPhoto} src={FP_PHOTOS.cardBack} alt="" width={880} height={1184} />
          <img className={styles.backFrame} src="/assets/familieparty/card-back-frame.svg" alt="" width={750} height={1000} />
        </span>
      </figure>
    );
  }

  return (
    <figure
      className={classes}
      style={themeVars}
      data-type={card!.type}
      data-card-id={card!.id}
      aria-label={cardAriaLabel(card!)}
      role="group"
    >
      <span className={styles.motif}>
        <img className={styles.cardImage} src={cardImage(card!.id)} alt="" width={750} height={1000} />
      </span>
      <span className={styles.typeTag}>{cardTypeLabel(card!.type)}</span>
      <figcaption className={styles.body}>
        <strong className={styles.name}>{card!.name}</strong>
        <span className={styles.effect}>{card!.effect}</span>
        <span className={`${styles.value} ${card!.type === "schluessel" ? styles.valueKey : ""}`}>
          {cardValueLabel(card!)}
        </span>
      </figcaption>
    </figure>
  );
}
