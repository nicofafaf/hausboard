"use client";

import { useEffect, useRef, useState } from "react";
import type { ImpulsArt, SpielImpuls, SpielSchluessel } from "./SpielBuehne";

/**
 * Erkennt aus den laufenden Meldungen eines Spiels den passenden Juice-Impuls.
 * Reine Textregeln, kein Eingriff in die Spiel-Logik. Jede neue Meldung löst
 * höchstens einen Impuls aus.
 */
export function impulsAusText(spiel: SpielSchluessel, text: string): ImpulsArt | null {
  const t = text.trim();
  if (!t) return null;
  if (spiel === "kopfgeld") {
    if (/ausgezahlt|Auszahlung|eingelöst|erledigt/i.test(t)) return "kopfgeld-auszahlung";
    if (/Kopfgeld\s*(ist\s*)?gesetzt|Kopfgeld auf|setzt ein Kopfgeld|Kopfgeld:\s/i.test(t)) return "kopfgeld-gesetzt";
    return null;
  }
  if (spiel === "nullstunde") {
    if (/zylinder|rastet|einrast|verriegelt|entriegelt|Lockdown|gesperrt|geöffnet/i.test(t)) return "zylinder";
    return null;
  }
  if (spiel === "schwarzmarkt") {
    if (/handel|gekauft|verkauft|gebucht|Buchung|Abschluss|Deal/i.test(t)) return "handel";
    return null;
  }
  if (spiel === "familieparty") {
    if (/Runde\s+\d+|Rundenwechsel|neue Runde|nächste Runde/i.test(t)) return "rundenwechsel";
    return null;
  }
  return null;
}

/** Beobachtet den zuletzt hinzugekommenen Text und gibt den Impuls mit laufender Nummer zurück. */
export function useSpielImpuls(
  spiel: SpielSchluessel,
  texte: ReadonlyArray<string | null | undefined>,
): SpielImpuls | null {
  const letzterText = useRef<string | null>(null);
  const nr = useRef(0);
  const [impuls, setImpuls] = useState<SpielImpuls | null>(null);
  const aktuell = [...texte].reverse().find((t): t is string => typeof t === "string" && t.trim().length > 0) ?? null;

  useEffect(() => {
    if (aktuell === letzterText.current) return;
    const vorher = letzterText.current;
    letzterText.current = aktuell;
    if (!aktuell || vorher === null) return;
    const art = impulsAusText(spiel, aktuell);
    if (!art) return;
    nr.current += 1;
    setImpuls({ art, nr: nr.current });
  }, [aktuell, spiel]);

  return impuls;
}
