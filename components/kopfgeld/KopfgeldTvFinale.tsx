"use client";

import { MISSION_LABEL } from "@/lib/kopfgeld/content";
import type { KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/** Finale am TV: Podium, Missionen, Schlucke und die zwei klaren Wege danach. */
export default function KopfgeldTvFinale({
  sicht,
  busy,
  error,
  onNochmal,
  onNeueRunde,
}: {
  sicht: KopfgeldTvSicht;
  busy: boolean;
  error: string | null;
  onNochmal: () => void;
  onNeueRunde: () => void;
}) {
  const s = sFuer(useSprache());
  const finale = sicht.finale;
  const name = (id: string) => sicht.spieler.find((s) => s.id === id)?.name ?? s("Unbekannt");
  if (!finale) {
    return (
      <div className="kftv__warte">
        <p className="kftv__kicker">{s("KOPFGELD")}</p>
        <h1 className="kftv__wartetitel">{s("Abrechnung")}</h1>
        <p className="kftv__wartetext">{s("Das Finale wird vorbereitet.")}</p>
      </div>
    );
  }
  const zeilen = [...finale.zeilen].sort((a, b) => a.platz - b.platz);
  const podest = zeilen.slice(0, 3);
  const weitere = zeilen.slice(3);
  const mvp = finale.mvp;

  return (
    <div className="kffinale" data-finale>
      <header className="kffinale__kopf">
        <div>
          <p className="kftv__kicker">{s("HAUSBOARD · KOPFGELD")}</p>
          <h1 className="kffinale__titel">{s("Das Finale")}</h1>
        </div>
        <p className="kffinale__regel">{s("Endstand, Chips, Arena, Schlucke, Sitz")}</p>
      </header>

      <div className="kffinale__podest">
        {podest.map((zeile) => (
          <article
            key={zeile.spielerId}
            className={`kffinale__karte kffinale__karte--p${zeile.platz}`}
            data-platz={zeile.platz}
          >
            <p className="kffinale__platz">{s("Platz {n}", { n: zeile.platz })}</p>
            <h2 className="kffinale__name">{name(zeile.spielerId)}</h2>
            <p className="kffinale__punkte">{zeile.endstand}</p>
            <p className="kffinale__zeile">
              {s("{n} Chips · {m} Schlucke", { n: zeile.chips, m: zeile.schlucke + zeile.finaleSchlucke })}
            </p>
            <p className="kffinale__mission">
              {s(MISSION_LABEL[zeile.missionId])} {s(zeile.missionErfuellt ? "erfüllt" : "offen")}
              {zeile.bonus > 0 ? ` ${s("· +{n} Bonus", { n: zeile.bonus })}` : ""}
            </p>
            {zeile.finaleSchlucke > 0 ? (
              <p className="kffinale__strafe">{s("{n} Schlucke Finale", { n: zeile.finaleSchlucke })}</p>
            ) : null}
          </article>
        ))}
      </div>

      {weitere.length > 0 ? (
        <div className="kffinale__weitere">
          {weitere.map((zeile) => (
            <p key={zeile.spielerId} className="kffinale__weiterezeile">
              <span>{s("Platz {n}", { n: zeile.platz })} · {name(zeile.spielerId)}</span>
              <span>
                {s("{n} Punkte · {m} Chips · {k} Schlucke", {
                  n: zeile.endstand,
                  m: zeile.chips,
                  k: zeile.schlucke + zeile.finaleSchlucke,
                })}
              </span>
            </p>
          ))}
        </div>
      ) : null}

      <div className="kffinale__mvp">
        <p>
          {s("Kopfgeldjäger: {x}", { x: name(mvp.kopfgeldjaegerId) })}
        </p>
        <p>
          {s("Saboteur: {x}", { x: name(mvp.saboteurId) })}
        </p>
        <p>
          {s("Glückskind: {x}", { x: name(mvp.glueckskindId) })}
        </p>
      </div>

      {error ? (
        <p className="kftv__fehler" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kffinale__aktionen">
        <button type="button" className="kftv__btn kftv__btn--gold" disabled={busy} onClick={onNochmal}>
          {s("Nochmal")}
        </button>
        <button type="button" className="kftv__btn" disabled={busy} onClick={onNeueRunde}>
          {s("Neue Runde")}
        </button>
      </div>
    </div>
  );
}
