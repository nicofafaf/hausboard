"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FamilyMinigameId } from "@/lib/games/familieparty/minigames/types";
import {
  markPracticeSeen,
  practiceGame,
  practiceHref,
  readPracticeSeen,
} from "@/lib/games/familieparty/practice";

/**
 * Angebot beim ersten Auftauchen eines Spiels. Der Merker hängt an Person und
 * Gerät; „kenne ich“ überspringt nur das Angebot, nie die laufende Partie.
 */
export default function FamiliePartyPracticeOffer({
  gameId,
  playerId,
  view,
}: {
  gameId: FamilyMinigameId;
  playerId?: string | null;
  view: "tv" | "pad";
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!readPracticeSeen(window.localStorage, gameId, playerId));
  }, [gameId, playerId]);

  if (!visible) return null;

  return (
    <aside className="fp-practice-offer" aria-label="Angebot: erst üben">
      <div>
        <strong>Neu: {practiceGame(gameId).title}</strong>
        <p>
          Erst sehen, wie es geht? Übe in einem eigenen Raum – ohne Einsatz, Taler oder Einfluss auf
          die Partie.
        </p>
      </div>
      <div className="fp-practice-offer__actions">
        <Link className="btn" href={practiceHref(gameId, view, playerId)} target="_blank">
          Üben
        </Link>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => {
            markPracticeSeen(window.localStorage, gameId, playerId);
            setVisible(false);
          }}
        >
          Kenne ich
        </button>
      </div>
    </aside>
  );
}
