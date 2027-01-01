"use client";

import { FELD_LABEL } from "@/lib/kopfgeld/felder";
import type { KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const RX = 45.5;
const RY = 42.5;

/**
 * Der Ring am TV: 36 oder 20 Felder als Ellipse, Spielsteine an ihrem Feld.
 * Reine Anzeige – Zahlen, Chips und Würfe kommen allein vom Server.
 */
export default function KopfgeldTvRing({ sicht, now }: { sicht: KopfgeldTvSicht; now: number }) {
  const s = sFuer(useSprache());
  const anzahl = sicht.felder.length;
  const aktiverId = sicht.aktiverId;
  const traegerId = sicht.kopfgeld.traegerId;
  const zielId = sicht.zug?.wurf && now < sicht.zug.wurf.ankunftAt ? sicht.zug.wurf.ziel : null;

  return (
    <div className="kfring" role="img" aria-label={s("Feldring mit {n} Feldern", { n: anzahl })}>
      <div className="kfring__ellipse" aria-hidden="true" />
      {sicht.felder.map((typ, index) => {
        const feldNr = index + 1;
        const winkel = (-Math.PI / 2) + (index / anzahl) * Math.PI * 2;
        const x = 50 + RX * Math.cos(winkel);
        const y = 50 + RY * Math.sin(winkel);
        const spielerHier = sicht.spieler.filter((s) => s.feld === feldNr).sort((a, b) => a.sitz - b.sitz);
        const oben = y < 50;
        return (
          <div
            key={feldNr}
            className={`kfring__feld kfring__feld--${typ.toLowerCase()}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            data-feld={feldNr}
            data-typ={typ}
            title={s("Feld {n}: {x}", { n: feldNr, x: s(FELD_LABEL[typ]) })}
          >
            <span className={`kfnode kfnode--${typ.toLowerCase()}${zielId === feldNr ? " is-ziel" : ""}`}>
              {feldNr}
            </span>
            {spielerHier.length > 0 ? (
              <span
                className={oben ? "kftokens is-unten" : "kftokens is-oben"}
                aria-label={s("Auf Feld {n}: {x}", { n: feldNr, x: spielerHier.map((p) => p.name).join(", ") })}
              >
                {spielerHier.map((s) => (
                  <span
                    key={s.id}
                    className={`kftoken kftoken--s${s.sitz}${s.id === aktiverId ? " is-aktiv" : ""}${
                      s.id === traegerId ? " is-kopfgeld" : ""
                    }${s.verbunden ? "" : " is-weg"}`}
                    data-token={s.id}
                    data-aktiv={s.id === aktiverId ? "true" : undefined}
                  >
                    {s.name.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
