/**
 * SCHWARZMARKT Abendwertung: reine Auswertung der gebuchten Geldbewegungen und
 * Partien eines Abends im Raum. Keine Schätzung, keine erfundenen Zahlen.
 */
import type {
  SmAbendHandel,
  SmAbendPartie,
  SmAbendPosten,
  SmAbendSpieler,
  SmAbendwertung,
} from "./types";

export function baueAbendwertung(eingabe: {
  partie: number;
  posten: readonly SmAbendPosten[];
  partien: readonly SmAbendPartie[];
  spieler: readonly { id: string; name: string; sitz: number }[];
}): SmAbendwertung {
  const spieler: SmAbendSpieler[] = [...eingabe.spieler]
    .sort((a, b) => a.sitz - b.sitz)
    .map((s) => {
      let verdient = 0;
      let ausgegeben = 0;
      let netto = 0;
      for (const p of eingabe.posten) {
        if (p.spielerId !== s.id) continue;
        netto += p.betrag;
        if (p.betrag > 0) verdient += p.betrag;
        else ausgegeben += -p.betrag;
      }
      const siege = eingabe.partien.filter((p) => p.gewinnerId === s.id).length;
      return { spielerId: s.id, name: s.name, verdient, ausgegeben, netto, siege };
    });

  let besterHandel: SmAbendHandel | null = null;
  for (const p of eingabe.posten) {
    if (p.betrag <= 0) continue;
    if (besterHandel && p.betrag <= besterHandel.betrag) continue;
    besterHandel = {
      spielerId: p.spielerId,
      name: eingabe.spieler.find((s) => s.id === p.spielerId)?.name ?? "Unbekannt",
      betrag: p.betrag,
      text: p.text,
      partie: p.partie,
      runde: p.runde,
    };
  }

  return {
    partie: Math.max(0, eingabe.partie),
    partien: [...eingabe.partien],
    spieler,
    besterHandel,
  };
}
