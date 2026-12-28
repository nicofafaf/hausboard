"use client";

import { MISSION_LABEL } from "@/lib/kopfgeld/content";
import type { KopfgeldTvSicht } from "@/lib/kopfgeld/types";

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
  const finale = sicht.finale;
  const name = (id: string) => sicht.spieler.find((s) => s.id === id)?.name ?? "Unbekannt";
  if (!finale) {
    return (
      <div className="kftv__warte">
        <p className="kftv__kicker">KOPFGELD</p>
        <h1 className="kftv__wartetitel">Abrechnung</h1>
        <p className="kftv__wartetext">Das Finale wird vorbereitet.</p>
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
          <p className="kftv__kicker">HAUSBOARD · KOPFGELD</p>
          <h1 className="kffinale__titel">Das Finale</h1>
        </div>
        <p className="kffinale__regel">Endstand, Chips, Arena, Schlucke, Sitz</p>
      </header>

      <div className="kffinale__podest">
        {podest.map((zeile) => (
          <article
            key={zeile.spielerId}
            className={`kffinale__karte kffinale__karte--p${zeile.platz}`}
            data-platz={zeile.platz}
          >
            <p className="kffinale__platz">Platz {zeile.platz}</p>
            <h2 className="kffinale__name">{name(zeile.spielerId)}</h2>
            <p className="kffinale__punkte">{zeile.endstand}</p>
            <p className="kffinale__zeile">
              {zeile.chips} Chips · {zeile.schlucke + zeile.finaleSchlucke} Schlucke
            </p>
            <p className="kffinale__mission">
              {MISSION_LABEL[zeile.missionId]} {zeile.missionErfuellt ? "erfüllt" : "offen"}
              {zeile.bonus > 0 ? ` · +${zeile.bonus} Bonus` : ""}
            </p>
            {zeile.finaleSchlucke > 0 ? (
              <p className="kffinale__strafe">{zeile.finaleSchlucke} Schlucke Finale</p>
            ) : null}
          </article>
        ))}
      </div>

      {weitere.length > 0 ? (
        <div className="kffinale__weitere">
          {weitere.map((zeile) => (
            <p key={zeile.spielerId} className="kffinale__weiterezeile">
              <span>Platz {zeile.platz} · {name(zeile.spielerId)}</span>
              <span>
                {zeile.endstand} Punkte · {zeile.chips} Chips · {zeile.schlucke + zeile.finaleSchlucke} Schlucke
              </span>
            </p>
          ))}
        </div>
      ) : null}

      <div className="kffinale__mvp">
        <p>
          Kopfgeldjäger: {name(mvp.kopfgeldjaegerId)}
        </p>
        <p>
          Saboteur: {name(mvp.saboteurId)}
        </p>
        <p>
          Glückskind: {name(mvp.glueckskindId)}
        </p>
      </div>

      {error ? (
        <p className="kftv__fehler" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kffinale__aktionen">
        <button type="button" className="kftv__btn kftv__btn--gold" disabled={busy} onClick={onNochmal}>
          Nochmal
        </button>
        <button type="button" className="kftv__btn" disabled={busy} onClick={onNeueRunde}>
          Neue Runde
        </button>
      </div>
    </div>
  );
}
