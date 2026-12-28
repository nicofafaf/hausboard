"use client";

/**
 * Die Brettrunde am TV (Baustein 4/5): 32 Felder, Würfel groß und ruhig,
 * Figuren laufen nach Serverzeit Feld für Feld. Nach dem Lauf entscheidet die
 * Feldart: Karte am Handy der Person am Zug (TV zeigt nur Kategorie, Feldart
 * und Timer), kurze Sonderfeld-Ansage oder direkt weiter. Bei „Richtig?“ wählt
 * der TV zwischen Richtig und Weiter. Läuft auch ohne WebGL als 2D-Brett.
 */
import { useEffect, useRef, useState } from "react";
import ActivityBrettLive from "./ActivityBrettLive";
import { BrettFigur } from "./BrettSymbole";
import ActivityKartenruecken from "../ActivityKartenruecken";
import {
  ACTIVITY_FELD_LABEL,
  activityFeldTyp,
} from "@/lib/activity/brett";
import { activityMoveFeld } from "@/lib/activity/brett-bewegung";
import { ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import type { ActivityBrettSpieler } from "./ActivityBrettBoard";
import type { PublicActivityState } from "@/lib/activity/engine";
import "./activity-brett.css";

export default function ActivityBrettSpiel({
  room,
  now,
  onEnd,
  onClose,
  onWertung,
  onVerstoss,
  tonStumm = false,
  onTonStumm,
  kontrollansicht = false,
  onKontrollansicht,
  busy = false,
  error = null,
}: {
  room: PublicActivityState;
  now: number;
  onEnd: () => void;
  onClose: () => void;
  onWertung: (outcome: "richtig" | "weiter") => void;
  onVerstoss?: () => void;
  tonStumm?: boolean;
  onTonStumm?: () => void;
  kontrollansicht?: boolean;
  onKontrollansicht?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const step = room.step ?? "wurf";
  const antwortRef = useRef<HTMLDivElement | null>(null);
  const [introAktiv, setIntroAktiv] = useState(true);
  // Die Kameraeinfahrt läuft einmal beim Öffnen des Spielbretts (1050 ms),
  // nicht erneut nach einem Wechsel in die Kontrollansicht und zurück.
  useEffect(() => {
    const timer = window.setTimeout(() => setIntroAktiv(false), 1100);
    return () => window.clearTimeout(timer);
  }, []);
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
      punkte: player.punkte ?? 0,
    };
  });
  const turnPlayer = spieler.find((person) => person.id === room.turnPlayerId) ?? null;
  const nextPlayer = room.nextPlayerId
    ? spieler.find((person) => person.id === room.nextPlayerId) ?? null
    : null;
  const zielFeld =
    (step === "laufen" || step === "feld" || step === "karte" || step === "wertung") &&
    room.move
      ? room.move.to
      : null;
  const zielLabel = zielFeld !== null ? ACTIVITY_FELD_LABEL[activityFeldTyp(zielFeld)] : null;
  const feldLabel = room.feldart
    ? ACTIVITY_FELD_LABEL[room.feldart]
    : zielLabel;
  const kategorieLabel = room.category ? ACTIVITY_CATEGORY_LABEL[room.category] : null;
  const fokusFeld = turnPlayer
    ? step === "laufen" && room.move
      ? activityMoveFeld(room.move, now)
      : (step === "feld" || step === "karte" || step === "wertung") && room.move
        ? room.move.to
        : turnPlayer.feld ?? 0
    : null;
  const die = room.die;
  const dieText = die === null || step === "wurf" ? "–" : String(die);
  const timerSekunden =
    step === "karte" && room.endsAt !== null
      ? Math.max(0, Math.ceil((room.endsAt - now) / 1000))
      : 0;
  const ruhig = kontrollansicht && room.modus === "solo";
  let naechsterSchritt = "Gleich geht es los.";
  if (step === "wurf") {
    naechsterSchritt = turnPlayer ? `${turnPlayer.name} würfelt am Handy.` : "Handy bereit.";
  } else if (step === "laufen") {
    naechsterSchritt = turnPlayer
      ? `${turnPlayer.name} läuft ${die ?? 0} ${die === 1 ? "Feld" : "Felder"}${
          zielFeld !== null ? ` bis Feld ${zielFeld + 1}` : ""
        }.`
      : "Die Figur läuft.";
  } else if (step === "feld") {
    naechsterSchritt = turnPlayer
      ? `${turnPlayer.name} landet auf ${zielLabel ?? "einem Feld"}.`
      : "Das Feld wird gezeigt.";
  } else if (step === "karte") {
    naechsterSchritt = turnPlayer ? `${turnPlayer.name} zeigt einen Begriff.` : "Die Karte läuft.";
  } else if (step === "wertung") {
    naechsterSchritt = "Der TV wertet: Richtig oder Weiter?";
  } else if (step === "ereignis") {
    naechsterSchritt = room.event?.text ?? "Kurze Feldansage.";
  } else if (step === "risiko") {
    naechsterSchritt = turnPlayer ? `${turnPlayer.name} wählt die Risikostufe.` : "Risiko wählen.";
  }

  // Die Antwortknöpfe liegen im Portal außerhalb des TV-Fokusrahmens. Damit
  // die Fernbedienung sie erreicht, bekommt „Richtig“ den Startfokus und
  // Links/Rechts wechselt; OK/Enter löst den Knopf aus.
  useEffect(() => {
    if (step !== "wertung") return;
    const buttons = () => [
      ...(antwortRef.current?.querySelectorAll<HTMLButtonElement>("[data-act-tv-answer]") ?? []),
    ];
    buttons()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown"
      ) {
        const list = buttons();
        if (list.length === 0) return;
        const index = list.indexOf(document.activeElement as HTMLButtonElement);
        const next = list[index <= 0 ? 1 : 0] ?? list[0];
        next?.focus();
        event.preventDefault();
        return;
      }
      if (event.key === "Enter" || event.key === "OK") {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          antwortRef.current?.contains(active) &&
          active.tagName === "BUTTON" &&
          !(active as HTMLButtonElement).disabled
        ) {
          event.preventDefault();
          (active as HTMLButtonElement).click();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [step, busy]);

  const mitte = (
    <div className="act-brett__spielmitte" data-act-tv-spiel>
      {step === "risiko" ? (
        <div
          className="act-brett__wurfbox act-brett__wurfbox--risiko"
          data-act-tv-step="risiko"
        >
          <p className="act-brett__wurfkicker">
            Zug {room.turnIndex + 1} · Klassik
          </p>
          <p className="act-brett__frage" data-act-tv-risiko-frage>
            Risiko wählen
          </p>
          <p className="act-brett__wurfstatus" data-act-tv-risiko-team>
            {turnPlayer ? `${turnPlayer.name} wählt 3, 4 oder 5 am Handy.` : "Das Team wählt am Handy."}
          </p>
          <div className="act-brett__risikoleiste" aria-label="Risikostufen">
            {[3, 4, 5].map((stufe) => (
              <span key={stufe} className="act-brett__risikostufe">
                <strong>{stufe}</strong>
                <span>{stufe} Punkte · {stufe} Schritte</span>
              </span>
            ))}
          </div>
        </div>
      ) : step === "karte" ? (
        <div className="act-brett__wurfbox act-brett__wurfbox--karte">
          <span
            className="act-brett__kartenruecken"
            data-act-tv-kartenruecken
            data-kartenruecken-thema={room.thema ?? ""}
          >
            <ActivityKartenruecken thema={room.thema} />
          </span>
          <p className="act-brett__wurfkicker">
            Zug {room.turnIndex + 1} · Karte
          </p>
          <div className="act-brett__wurfzeile">
            <div className="act-brett__diebox">
              <p className="act-brett__dielabel">Zeit</p>
              <div
                className="act-brett__die act-brett__die--timer"
                data-act-tv-timer={String(timerSekunden)}
                aria-label={`Noch ${timerSekunden} Sekunden`}
              >
                {timerSekunden}
              </div>
            </div>
            <div className="act-brett__wurftext">
              <p
                className="act-brett__kategorie"
                data-act-tv-category={kategorieLabel ?? ""}
              >
                {kategorieLabel ?? "Karte"}
              </p>
              {room.modus === "klassik" && room.risiko ? (
                <p className="act-brett__risiko-gross" data-act-tv-risiko={String(room.risiko)}>
                  Risiko {room.risiko}
                </p>
              ) : null}
              {room.offeneRunde ? (
                <p className="act-brett__wurfstatus" data-act-tv-offen>
                  Offenes Feld · alle anderen Teams buzzern
                </p>
              ) : null}
              {room.buzzer ? (
                <p className="act-brett__wurfstatus" data-act-tv-buzzer>
                  {room.buzzer.playerName} buzzert zuerst!
                </p>
              ) : null}
              <p
                className="act-brett__feldart"
                data-act-tv-feldart={feldLabel ?? ""}
                data-act-tv-ziel={zielFeld !== null ? zielFeld + 1 : ""}
              >
                Feldart: <strong>{feldLabel ?? "Feld"}</strong>
              </p>
              {room.termPunkte > 1 && room.modus !== "klassik" ? (
                <p className="act-brett__wurfstatus" data-act-tv-doppel>
                  Doppel · {room.termPunkte} Punkte für den Begriff.
                </p>
              ) : null}
              <p className="act-brett__wurfstatus" data-act-tv-step="karte">
                {turnPlayer ? `${turnPlayer.name} zeigt am Handy.` : "Handy zeigt den Begriff."}
              </p>
            </div>
          </div>
        </div>
      ) : step === "wertung" ? (
        <div
          className="act-brett__wurfbox act-brett__wurfbox--wertung"
          data-act-tv-step="wertung"
          data-act-tv-ask="richtig"
        >
          <p className="act-brett__wurfkicker">
            Zug {room.turnIndex + 1} · Wertung
          </p>
          <div className="act-brett__wurfzeile">
            <div className="act-brett__diebox">
              <p className="act-brett__dielabel">Zeit</p>
              <div
                className="act-brett__die act-brett__die--timer"
                data-act-tv-timer="0"
                aria-label="Zeit vorbei"
              >
                0
              </div>
            </div>
            <div className="act-brett__wurftext">
              <p className="act-brett__frage">Richtig?</p>
              <p className="act-brett__wurfstatus" data-act-tv-turn>
                {turnPlayer?.name}
                {kategorieLabel ? ` · ${kategorieLabel}` : ""}
                {room.modus === "klassik" && room.risiko
                  ? ` · Risiko ${room.risiko}`
                  : room.termPunkte > 1
                    ? ` · ${room.termPunkte} Punkte`
                    : ""}
              </p>
              {room.modus === "klassik" && room.risiko ? (
                <p className="act-brett__risiko-gross" data-act-tv-risiko={String(room.risiko)}>
                  Risiko {room.risiko}
                </p>
              ) : null}
              {room.offeneRunde && room.buzzer ? (
                <p className="act-brett__wurfstatus" data-act-tv-buzzer>
                  {room.buzzer.playerName} buzzert zuerst!
                </p>
              ) : null}
              <div
                className="act-brett__antworten"
                ref={antwortRef}
                role="group"
                aria-label="Richtig oder Weiter"
              >
                <button
                  type="button"
                  className="act-brett__antwort act-brett__antwort--richtig"
                  data-act-tv-answer="richtig"
                  disabled={busy}
                  onClick={() => onWertung("richtig")}
                >
                  Richtig
                </button>
                <button
                  type="button"
                  className="act-brett__antwort"
                  data-act-tv-answer="weiter"
                  disabled={busy}
                  onClick={() => onWertung("weiter")}
                >
                  Weiter
                </button>
                <button
                  type="button"
                  className="act-brett__antwort act-brett__antwort--verstoss"
                  data-act-tv-verstoss
                  disabled={busy}
                  onClick={() => onVerstoss?.()}
                >
                  Verstoß
                </button>
              </div>
              <p
                className="act-brett__feldart"
                data-act-tv-feldart={feldLabel ?? ""}
              >
                Feldart: <strong>{feldLabel ?? "Feld"}</strong>
              </p>
              {nextPlayer ? (
                <p className="act-brett__naechster" data-act-tv-next>
                  Danach: {nextPlayer.name}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : step === "ereignis" ? (
        <div
          className="act-brett__wurfbox act-brett__wurfbox--ereignis"
          data-act-tv-step="ereignis"
          data-act-tv-event={room.event?.art ?? ""}
        >
          <p className="act-brett__wurfkicker">
            Zug {room.turnIndex + 1} · Feldansage
          </p>
          <div className="act-brett__wurfzeile">
            <div className="act-brett__diebox">
              <p className="act-brett__dielabel">Feld</p>
              <div className="act-brett__die act-brett__die--feld" aria-hidden="true">
                {(turnPlayer?.feld ?? 0) + 1}
              </div>
            </div>
            <div className="act-brett__wurftext">
              <p className="act-brett__ereignis" data-act-tv-event-text>
                {room.event?.text ?? "Ereignis."}
              </p>
              <p
                className="act-brett__feldart"
                data-act-tv-feldart={feldLabel ?? ""}
              >
                Feldart: <strong>{feldLabel ?? "Feld"}</strong>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="act-brett__wurfbox">
          <p className="act-brett__wurfkicker">
            Zug {room.turnIndex + 1}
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
      )}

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
            const punkte = person.punkte ?? 0;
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
                data-act-brett-figurkey={person.figur}
              >
                <BrettFigur farbe={person.farbe} className="act-brett__startfigur" />
                <span className="act-brett__startname">{person.name}</span>
                <span className="act-brett__startfeld">Feld {(person.feld ?? 0) + 1}</span>
                <span
                  className="act-brett__startpunkte"
                  data-act-brett-punkte={String(punkte)}
                >
                  {punkte === 1 ? "1 Punkt" : `${punkte} Punkte`}
                </span>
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
          <p data-act-tv-modus>
            {room.modus === "klassik"
              ? "Klassik"
              : room.modus === "blitz"
                ? `Blitz-Party · Ziel Feld ${room.zielIndex + 1}`
                : "Würfel-Solo"}
          </p>
        </div>
        {error ? (
          <p className="act-brett__fehler" role="alert">
            {error}
          </p>
        ) : null}
        <div className="act-brett__kopfaktionen">
          {room.modus === "solo" ? (
            <button
              type="button"
              className="act-brett__close act-kontrolle"
              data-act-kontrollansicht
              aria-pressed={ruhig}
              onClick={onKontrollansicht}
            >
              {ruhig ? "Zurück" : "Kontrollansicht"}
            </button>
          ) : null}
          <button
            type="button"
            className="act-brett__close act-mute"
            data-act-mute
            aria-pressed={tonStumm}
            aria-label={tonStumm ? "Ton einschalten" : "Ton stummschalten"}
            onClick={() => onTonStumm?.()}
          >
            {tonStumm ? "Ton aus" : "Ton an"}
          </button>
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
        {ruhig ? (
          <section
            className="act-brett__kontroll"
            data-act-tv-kontrollansicht
            aria-label="Stille Kontrollansicht"
          >
            <header className="act-brett__kontrollkopf">
              <p className="act-brett__kontrollkicker">Kontrollansicht · Würfel-Solo · ohne Ton</p>
              <h3>Wo die Gruppe steht</h3>
            </header>
            <ul className="act-brett__kontrollliste">
              {spieler.map((person) => {
                const aktiv = person.id === room.turnPlayerId;
                return (
                  <li
                    key={person.id}
                    className={
                      aktiv
                        ? "act-brett__kontrollzeile act-brett__kontrollzeile--aktiv"
                        : "act-brett__kontrollzeile"
                    }
                    data-act-kontroll-spieler={person.name}
                  >
                    <BrettFigur farbe={person.farbe} className="act-brett__kontrollfigur" />
                    <span className="act-brett__kontrollname">{person.name}</span>
                    <span className="act-brett__kontrollfeld">
                      Feld {((person.feld ?? 0) % 32 + 32) % 32 + 1}
                    </span>
                    <span
                      className="act-brett__kontrollpunkte"
                      data-act-brett-punkte={String(person.punkte ?? 0)}
                    >
                      {person.punkte === 1 ? "1 Punkt" : `${person.punkte ?? 0} Punkte`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="act-brett__kontrollnext">
              <p className="act-brett__kontrollkicker">Was als Nächstes kommt</p>
              <p className="act-brett__kontrolltext" data-act-kontroll-next>
                {naechsterSchritt}
              </p>
              {nextPlayer && nextPlayer.id !== turnPlayer?.id ? (
                <p className="act-brett__kontrollsub" data-act-kontroll-danach>
                  Danach: {nextPlayer.name}
                </p>
              ) : null}
            </div>
          </section>
        ) : (
          <ActivityBrettLive
            intro={introAktiv}
            spieler={spieler}
            modus="spiel"
            aktivId={room.turnPlayerId}
            zielFeld={zielFeld}
            fokusFeld={fokusFeld}
            mitte={mitte}
          />
        )}
      </div>
    </div>
  );
}
