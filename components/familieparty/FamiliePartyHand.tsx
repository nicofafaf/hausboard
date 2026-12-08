/**
 * Kartenhand: am TV eine Reihe, am Handy eine große Karte.
 *
 * Die Komponente bekommt fertige Karten-Ids (Teilmenge oder alle 30) und
 * rendert nichts weiter als Karten – keine Spielregel, keinen Zustand.
 */
import { cardById } from "@/lib/familieparty/cards";
import FamiliePartyCard from "./FamiliePartyCard";
import styles from "./familiepartyCards.module.css";

interface HandProps {
  cardIds: readonly string[];
  /** Überschrift über der Reihe; `null` blendet sie aus. */
  label?: string | null;
  /** Verdeckte Karten (z. B. vor der Minispielwahl). */
  faceDown?: boolean;
  /** Optionaler Zusatz je Karte unter der Reihe, z. B. „Zeit · 12 s“. */
  captions?: readonly string[];
}

/** TV: alle übergebenen Karten als Reihe, horizontal scrollbar. */
export function FamiliePartyHand({ cardIds, label = "Kartenhand", faceDown = false, captions }: HandProps) {
  // Verdeckte Karten brauchen keine Vorderseite – dann zählt nur ihre Anzahl.
  const entries = faceDown
    ? cardIds.map((id, index) => ({ id: id || `verdeckt-${index}`, cardId: null as string | null }))
    : cardIds
        .map((id) => cardById(id))
        .filter((card) => card !== null)
        .map((card) => ({ id: card.id, cardId: card.id }));
  if (entries.length === 0) return null;

  return (
    <section className={styles.hand} aria-label={label ?? "Kartenhand"}>
      {label ? <p className={styles.handLabel}>{label}</p> : null}
      <ul className={styles.handList}>
        {entries.map((entry, index) => (
          <li key={`${entry.id}-${index}`} className={styles.handItem}>
            <FamiliePartyCard cardId={entry.cardId ?? undefined} faceDown={faceDown} size="tv" />
            {captions?.[index] ? <span className={styles.caption}>{captions[index]}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Handy: eine Karte groß, fest im Blick. */
export function FamiliePartySingleCard({ cardId, label = null }: { cardId: string; label?: string | null }) {
  const card = cardById(cardId);
  if (!card) return null;
  return (
    <div className={styles.single}>
      {label ? <p className={styles.handLabel}>{label}</p> : null}
      <FamiliePartyCard cardId={card.id} size="phone" />
    </div>
  );
}
