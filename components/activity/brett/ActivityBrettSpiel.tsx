"use client";

/**
 * Die Brettrunde am TV (Baustein 4): 32 Felder, Würfel groß und ruhig,
 * Figuren laufen nach Serverzeit Feld für Feld, das Zielfeld ist markiert
 * und die Feldart steht da, bevor die nächste Person drankommt. Die Kamera
 * folgt der laufenden Figur nur dezent. Läuft auch ohne WebGL als 2D-Brett.
 */
import ActivityBrettLive from "./ActivityBrettLive";
import { BrettFigur } from "./BrettSymbole";
import {
  ACTIVITY_FELD_LABEL,
  activityFeldTyp,
} from "@/lib/activity/brett";
import { activityMoveFeld } from "@/lib/activity/brett-bewegung";
import type { ActivityBrettSpieler } from "./ActivityBrettBoard";
import type { PublicActivityState } from "@/lib/activity/engine";
import "./activity-brett.css";

export default function ActivityBrettSpiel({
  room,
  now,
  onEnd,
  onClose,
  busy = false,
  error = null,
}: {
  room: PublicActivityState;
  now: number;
  onEnd: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const step = room.step ?? "wurf";
  const spieler: ActivityBrettSpieler[] = room.players.map((player) => {
    let feld = player.feld;
    if (step === "laufen" && room.move && room.move.playerId === player.id) {
      feld = activityMoveFeld(room.move, now);
    }
    return {
      id: player.id,
      name: player.name,
      farbe: player.farbe,
      figur: player.figur,
      bereit: player.bereit,
      feld,
    };
  });
  const turnPlayer = spieler.find((person) => person.id === room.turnPlayerId) ?? null;
  const nextPlayer = room.nextPlayerId
    ? spieler.find((person) => person.id === room.nextPlayerId) ?? null
    : null;
  const zielFeld =
    step === "laufen" && room.move
      ? room.move.to
      : step === "feld" && room.move
        ? room.move.to
        : null;
  const zielLabel = zielFeld !== null ? ACTIVITY_FELD_LABEL[activityFeldTyp(zielFeld)] : null;
  const fokusFeld = turnPlayer
    ? step === "laufen" && room.move
      ? activityMoveFeld(room.move, now)
      : step === "feld" && room.move
        ? room.move.to
        : turnPlayer.feld ?? 0
    : null;
  const die = room.die;
  const dieText = die === null || step === "wurf" ? "–" : String(die);

  const mitte = (
    <div className="act-brett__spielmitte" data-act-tv-spiel>
      <div className="act-brett__wurfbox">
        <p className="act-brett__wurfkicker">
          Runde {room.round} von {room.totalRounds} · Zug {room.turnIndex + 1} von{" "}
          {room.totalTurns}
        </p>
        <div className="act-brett__wurfzeile">
          <div className="act-brett__diebox">
            <p className="act-brett__dielabel">Wurf</p>
            <div
              className={
                dieText === "–" ? "act-brett__die" : "act-brett__die act-brett__die--geworfen"
              }
              data-act-tv-die={die === null || step === "wurf" ? "" : String(die)}
              aria-label={
                die === null || step === "wurf" ? "Noch nicht gewürfelt" : `Gewürfelt: ${die}`
              }
            >
              {dieText}
            </div>
          </div>
          <div className="act-brett__wurftext">
            <p className="act-brett__dran" data-act-tv-turn>
              {turnPlayer ? `${turnPlayer.name} ist dran` : "Gleich geht es los"}
            </p>
            {step === "wurf" ? (
              <p className="act-brett__wurfstatus" data-act-tv-step="wurf">
                {turnPlayer ? `${turnPlayer.name} würfelt am Handy.` : "Handy bereit."}
              </p>
            ) : null}
            {step === "laufen" ? (
              <p className="act-brett__wurfstatus" data-act-tv-step="laufen">
                {turnPlayer?.name} läuft {die} {die === 1 ? "Feld" : "Felder"}.
              </p>
            ) : null}
            {step === "feld" ? (
              <p className="act-brett__wurfstatus" data-act-tv-step="feld">
                {turnPlayer?.name} landet auf {zielLabel}.
              </p>
            ) : null}
            {zielLabel !== null ? (
              <p
                className="act-brett__feldart"
                data-act-tv-feldart={zielLabel}
                data-act-tv-ziel={zielFeld !== null ? zielFeld + 1 : ""}
              >
                Feldart: <strong>{zielLabel}</strong>
              </p>
            ) : null}
            {step === "feld" && nextPlayer ? (
              <p className="act-brett__naechster" data-act-tv-next>
                Danach: {nextPlayer.name}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <section
        className="act-brett__startbox"
        data-act-brett-spielfiguren
        aria-label="Figuren auf dem Brett"
      >
        <h3 className="act-brett__starthead">
          Figuren
          <span className="act-brett__startcount">{spieler.length}</span>
        </h3>
        <ul className="act-brett__startliste">
          {spieler.map((person) => {
            const aktiv = person.id === room.turnPlayerId;
            return (
              <li
                key={person.id}
                className={
                  aktiv
                    ? "act-brett__startperson act-brett__startperson--aktiv"
                    : "act-brett__startperson"
                }
                data-act-brett-figur={person.id}
                data-act-brett-farbe={person.farbe}
                data-act-brett-name={person.name}
              >
                <BrettFigur farbe={person.farbe} className="act-brett__startfigur" />
                <span className="act-brett__startname">{person.name}</span>
                <span className="act-brett__startfeld">Feld {(person.feld ?? 0) + 1}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );

  return (
    <div className="act-brett act-brett--spiel" data-act-tv-phase="spiel" data-act-brett>
      <header className="act-brett__kopf">
        <div className="act-brett__kopftext">
          <h2>Activity</h2>
          <p>
            Spielbrett · Runde {room.round} von {room.totalRounds}
          </p>
        </div>
        {error ? (
          <p className="act-brett__fehler" role="alert">
            {error}
          </p>
        ) : null}
        <div className="act-brett__kopfaktionen">
          <button
            type="button"
            className="act-brett__close"
            data-act-stage-action="end"
            disabled={busy}
            onClick={onEnd}
          >
            Ende
          </button>
          <button
            type="button"
            className="act-brett__close"
            data-act-stage-action="close"
            disabled={busy}
            onClick={onClose}
          >
            Lobby schließen
          </button>
        </div>
      </header>
      <div className="act-brett__rahmen">
        <ActivityBrettLive
          spieler={spieler}
          modus="spiel"
          aktivId={room.turnPlayerId}
          zielFeld={zielFeld}
          fokusFeld={fokusFeld}
          mitte={mitte}
        />
      </div>
    </div>
  );
}
