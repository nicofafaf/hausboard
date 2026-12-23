"use client";

import { useEffect, useRef, useState } from "react";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";
import {
  markPracticeSeen,
  practiceGame,
  readPracticeSeen,
} from "@/lib/familieparty/practice";
import { familiepartyPracticeAction } from "@/lib/gameActions";
import { PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

/**
 * Angebot im normalen Minispiel-Ablauf. „Kenne ich“ setzt den Merker pro
 * Person und Gerät und überspringt das Angebot beim nächsten Mal.
 */
export default function FamiliePartyPracticeOffer({
  gameId,
  code,
  playerId,
  view,
}: {
  gameId: FamilyMinigameId;
  code: string;
  playerId?: string | null;
  view: "tv" | "pad";
}) {
  const [visible, setVisible] = useState(true);
  const [seen, setSeen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const knownRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const known = readPracticeSeen(window.localStorage, gameId, playerId);
    setSeen(known);
    setVisible(true);
  }, [gameId, playerId]);

  useEffect(() => {
    if (seen && visible) formRef.current?.requestSubmit(knownRef.current);
  }, [seen, visible]);

  if (!visible) return null;
  const game = practiceGame(gameId);

  // Der TV zeigt nur das Angebot. Die Entscheidung gehört ans Handy: Ein
  // TV-Konto darf keine Familien-Aktion auslösen, sonst landet die Bühne auf
  // „Kein Zugang“ und die Übung fällt aus.
  if (view === "tv") {
    return (
      <div className="fp-practice-offer" aria-label="Angebot: erst üben">
        <div>
          <strong>{game.title} zuerst üben?</strong>
          <p>Entscheidung am Handy: Üben oder Kenne ich. Ohne Wetten, Taler oder Rekord.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fp-practice-offer" aria-label="Angebot: erst üben">
      <div>
        <strong>{game.title} zuerst üben?</strong>
        <p>
          Gleiche Bühne, gleiche Zeit: eine echte Übungsrunde ohne Wetten, Taler
          oder Rekord. Sechs Sekunden Entscheidung.
        </p>
      </div>
      <form ref={formRef} action={familiepartyPracticeAction} className="fp-practice-offer__buttons">
        <input type="hidden" name="code" value={code} />
        <button ref={knownRef} type="submit" name="decision" value="kenne" hidden />
        <PrimaerKnopf type="submit" name="decision" value="ueben">
          Üben
        </PrimaerKnopf>
        <SekundaerKnopf
          type="submit"
          onClick={() => {
            markPracticeSeen(window.localStorage, gameId, playerId);
            setVisible(false);
          }}
        >
          Kenne ich
        </SekundaerKnopf>
      </form>
    </div>
  );
}
