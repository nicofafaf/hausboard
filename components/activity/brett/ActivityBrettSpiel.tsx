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
  activityBrettLayout,
  activityFeldTyp,
} from "@/lib/activity/brett";
import type { ActivityFarbe } from "@/lib/activity/figuren";
import {
  ACTIVITY_CHOR_WALK_START_MS,
  activityChorFeld,
  activityChorPhase,
  activityChorSchrittMs,
  activityChorWegMs,
  activityMoveFeld,
} from "@/lib/activity/brett-bewegung";
import { ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import type { ActivityBrettSpieler } from "./ActivityBrettBoard";
import type { PublicActivityState } from "@/lib/activity/engine";
import { reduzierteBewegung } from "@/lib/game/juice";
import { playActivityTon } from "@/lib/activity/audio";
import Funken from "@/components/game/juice/Funken";
import "@/components/game/juice/juice.css";
import "./activity-brett.css";

type Chor = {
  art: "ok" | "verstoss";
  actorId: string;
  von: number;
  ziel: number;
  schritte: number;
  startedAt: number;
  restMs: number | null;
  reduziert: boolean;
  seed: number;
};

export default function ActivityBrettSpiel({
  room,
  now,
  onEnd,
  onClose,
  onJuryOverride,
  onBuzzerWertung,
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
  onJuryOverride?: (outcome: "ok" | "verstoss") => void;
  onBuzzerWertung?: (outcome: "richtig" | "falsch") => void;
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
  const [aufloTick, setAufloTick] = useState(0);
  const [goldAusloeser, setGoldAusloeser] = useState(0);
  const auflo = room.brettAufloesung;
  const aufloKey = auflo
    ? `${auflo.startedAt}:${auflo.endsAt}:${auflo.art}:${auflo.actorId ?? ""}:${auflo.outcome}`
    : "";
  const aufloRef = useRef<{ key: string; start: number } | null>(null);
  if (auflo && aufloRef.current?.key !== aufloKey) {
    // Reconnectfest: aus der Serverzeit hochrechnen, wie viel schon lief.
    const versatz = Math.max(0, room.now - auflo.startedAt);
    aufloRef.current = { key: aufloKey, start: Date.now() - versatz };
  }
  const aufloElapsed =
    auflo && aufloRef.current?.key === aufloKey
      ? Math.max(0, Date.now() - aufloRef.current.start)
      : 0;
  const osReduziert = reduzierteBewegung();
  const reduziert = osReduziert || room.reduziert === true;
  const tonStill = tonStumm || kontrollansicht;
  const aufloAudio = useRef<{ key: string; schritt: number; gelandet: boolean; start: boolean }>({
    key: "",
    schritt: 0,
    gelandet: false,
    start: false,
  });

  // Choreografie-Takt: 50 ms, nur solange die Auflösung läuft.
  useEffect(() => {
    if (!auflo) return;
    const timer = window.setInterval(() => setAufloTick((value) => value + 1), 50);
    return () => window.clearInterval(timer);
  }, [aufloKey, auflo]);

  // Audio zur Choreografie: Akkord, Schritt-Klicks, Bass-Impuls, Ziel-Fanfare.
  useEffect(() => {
    if (!auflo) return;
    const audio = aufloAudio.current;
    if (audio.key !== aufloKey) {
      audio.key = aufloKey;
      audio.schritt = 0;
      audio.gelandet = false;
      audio.start = false;
    }
    const elapsed =
      aufloRef.current?.key === aufloKey ? Math.max(0, Date.now() - aufloRef.current.start) : 0;
    const reduziertJetzt = osReduziert || room.reduziert === true;
    const schritte = auflo.art === "ok" ? Math.max(0, auflo.schritte) : 0;
    if (!audio.start) {
      audio.start = true;
      if (!tonStill) playActivityTon(auflo.art === "ok" ? "hitstop" : "bass");
      if (reduziertJetzt) {
        audio.gelandet = true;
        if (!tonStill) playActivityTon(auflo.sieg ? "fanfare" : auflo.art === "ok" ? "richtig" : "bass");
        if (auflo.gold) setGoldAusloeser((wert) => wert + 1);
      }
    }
    if (auflo.art === "ok" && !reduziertJetzt) {
      const gelaufen = Math.min(
        schritte,
        Math.max(
          0,
          Math.floor((elapsed - ACTIVITY_CHOR_WALK_START_MS) / activityChorSchrittMs(schritte)),
        ),
      );
      while (audio.schritt < gelaufen) {
        audio.schritt += 1;
        if (!tonStill) playActivityTon("schritt");
      }
      const walkEnde = ACTIVITY_CHOR_WALK_START_MS + activityChorWegMs(schritte);
      if (elapsed >= walkEnde && !audio.gelandet) {
        audio.gelandet = true;
        if (!tonStill) playActivityTon(auflo.sieg ? "fanfare" : "richtig");
        if (auflo.gold) setGoldAusloeser((wert) => wert + 1);
      }
    }
  }, [aufloKey, aufloTick, auflo, tonStill, osReduziert, room.reduziert]);

  const chor: Chor | null =
    auflo && aufloRef.current?.key === aufloKey
      ? {
          art: auflo.art,
          actorId: auflo.actorId ?? "",
          von: auflo.vonFeld,
          ziel: auflo.zielFeld,
          schritte: auflo.art === "ok" ? Math.max(0, auflo.schritte) : 0,
          startedAt: aufloRef.current.start,
          restMs: null,
          reduziert,
          seed: (Math.abs(Math.trunc(auflo.startedAt)) % 97) + 3,
        }
      : null;
  const chorElapsed = chor ? Math.max(0, Date.now() - chor.startedAt) : 0;
  const chorPhase: ActivityBrettSpieler["chorPhase"] = chor
    ? activityChorPhase(chorElapsed, chor.schritte, { art: chor.art, reduziert: chor.reduziert })
    : null;
  const chorSchritt =
    chor && chor.art === "ok" && !chor.reduziert
      ? Math.min(
          chor.schritte,
          Math.max(
            0,
            Math.floor((chorElapsed - ACTIVITY_CHOR_WALK_START_MS) / activityChorSchrittMs(chor.schritte)),
          ),
        )
      : 0;
  const chorFeld = chor
    ? activityChorFeld(chorElapsed, chor.von, chor.ziel, chor.schritte, {
        art: chor.art,
        reduziert: chor.reduziert,
      })
    : null;

  const laenge = room.brettLaenge;
  const layout = activityBrettLayout(laenge);
  const zielIndex = room.zielIndex;
  const turnPlayerRaw = room.turnPlayerId
    ? (room.players.find((player) => player.id === room.turnPlayerId) ?? null)
    : null;
  const turnTeamId = turnPlayerRaw?.teamId ?? room.teamId;
  const turnTeam = room.teams.find((team) => team.id === turnTeamId) ?? null;
  const nextPlayer = room.nextPlayerId
    ? (room.players.find((player) => player.id === room.nextPlayerId) ?? null)
    : null;
  const chorTeamId = chor?.actorId
    ? (room.players.find((player) => player.id === chor.actorId)?.teamId ?? null)
    : null;
  const spieler: ActivityBrettSpieler[] = room.teams.map((team) => {
    let feld = team.feld ?? 0;
    if (step === "laufen" && room.move && (room.move.playerId === room.turnPlayerId) && team.id === turnTeamId) {
      feld = activityMoveFeld(room.move, now);
    }
    const istChor = chorTeamId === team.id;
    if (istChor && chorFeld !== null) feld = chorFeld;
    const farbe: ActivityFarbe =
      team.color === "rot" ? "rost" : (team.color as ActivityFarbe);
    return {
      id: team.id,
      name: team.name,
      farbe,
      figur: (team.figur ?? "wettmeister") as ActivityBrettSpieler["figur"],
      bereit: true,
      feld,
      punkte: team.score,
      chor: istChor ? chor!.art : null,
      chorSchritt: istChor ? chorSchritt : 0,
      chorPhase: istChor ? chorPhase : null,
    };
  });
  const endspurt = spieler.some((person) => (person.feld ?? 0) >= layout.endspurtAb);
  const turnPlayer = turnTeam
    ? (spieler.find((person) => person.id === turnTeam.id) ?? null)
    : null;
  const zielFeld =
    (step === "laufen" || step === "feld" || step === "karte") && room.move
      ? room.move.to
      : null;
  const zielLabel = zielFeld !== null ? ACTIVITY_FELD_LABEL[activityFeldTyp(zielFeld, laenge)] : null;
  const feldLabel = room.feldart
    ? ACTIVITY_FELD_LABEL[room.feldart]
    : zielLabel;
  const kategorieLabel = room.category ? ACTIVITY_CATEGORY_LABEL[room.category] : null;
  const fokusFeld = turnPlayer
    ? step === "laufen" && room.move
      ? activityMoveFeld(room.move, now)
      : step === "aufloesung" && auflo
        ? auflo.zielFeld
        : (step === "feld" || step === "karte") && room.move
          ? room.move.to
          : (turnPlayer.feld ?? 0)
    : null;
  const die = room.die;
  const dieText = die === null || step === "wurf" ? "–" : String(die);
  const timerSekunden =
    step === "karte" && room.buzzer && room.buzzerRestMs !== null
      ? Math.max(0, Math.ceil(room.buzzerRestMs / 1000))
      : step === "karte" && room.endsAt !== null
        ? Math.max(0, Math.ceil((room.endsAt - now) / 1000))
        : Math.max(0, Math.ceil(room.turnMs / 1000));
  const ruhig = kontrollansicht && room.modus === "solo";
  const dauerText =
    room.modus === "blitz"
      ? "Blitz-Party · Ziel Feld 16"
      : `${room.spielzeitMin} min · ${laenge} Felder`;
  const countdownText = `${Math.floor(timerSekunden / 60)}:${String(timerSekunden % 60).padStart(2, "0")}`;
  const timerKnapp = step === "karte" && timerSekunden > 0 && timerSekunden <= 10;
  const gesperrteTeams = (room.buzzerGesperrt ?? [])
    .map((id) => room.teams.find((team) => team.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  let naechsterSchritt = "Gleich geht es los.";
  if (step === "wurf") {
    naechsterSchritt = turnPlayerRaw ? `${turnPlayerRaw.name} würfelt am Handy.` : "Handy bereit.";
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
    naechsterSchritt = turnPlayerRaw ? `${turnPlayerRaw.name} zeigt einen Begriff.` : "Die Karte läuft.";
  } else if (step === "aufloesung") {
    naechsterSchritt =
      auflo?.art === "ok"
        ? `${auflo.punkte} Punkte · ${auflo.schritte} ${auflo.schritte === 1 ? "Feld" : "Felder"}.`
        : auflo?.outcome === "zeit"
          ? "Zeit vorbei · 0 Punkte."
          : auflo?.outcome === "fertig"
            ? "Fertig · 0 Punkte."
            : "0 Punkte.";
  } else if (step === "ereignis") {
    naechsterSchritt = room.event?.text ?? "Kurze Feldansage.";
  } else if (step === "risiko") {
    naechsterSchritt = turnPlayerRaw ? `${turnPlayerRaw.name} wählt die Risikostufe.` : "Risiko wählen.";
  } else if (step === "offen") {
    naechsterSchritt = "Offene Runde · 6 Punkte · alle raten mit.";
  }

  // Die Antwortknöpfe liegen im Portal außerhalb des TV-Fokusrahmens. Damit
  // die Fernbedienung sie erreicht, bekommt „Richtig“ den Startfokus und
  // Links/Rechts wechselt; OK/Enter löst den Knopf aus.
  const buzzerWertungOffen = step === "karte" && room.offeneRunde && Boolean(room.buzzer);
  useEffect(() => {
    if (!buzzerWertungOffen) return;
    const buttons = () => [
      ...(antwortRef.current?.querySelectorAll<HTMLButtonElement>(
        "[data-act-tv-answer], [data-act-tv-buzzer-answer]",
      ) ?? []),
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
  }, [step, busy, buzzerWertungOffen, room.buzzer?.playerId]);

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
      ) : step === "offen" ? (
        <div
          className="act-brett__wurfbox act-brett__offen"
          data-act-tv-step="offen"
          data-act-tv-offen-banner
        >
          <p className="act-brett__offenkicker">Nächstes Feld</p>
          <p className="act-brett__offentitel" data-act-tv-offen-titel>
            OFFENE RUNDE
          </p>
          <p className="act-brett__offenpunkte">6 PUNKTE · ALLE RATEN MIT</p>
          <p className="act-brett__wurfstatus">
            {turnPlayer ? `${turnPlayer.name} zeigt gleich den Begriff.` : "Gleich geht es los."}
          </p>
        </div>
      ) : step === "karte" ? (
        <div
          className={`act-brett__wurfbox act-brett__wurfbox--karte${room.offeneRunde ? " act-brett__wurfbox--offen" : ""}`}
        >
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
                className={`act-brett__die act-brett__die--timer${timerKnapp ? " act-brett__die--knapp" : ""}`}
                data-act-tv-timer={String(timerSekunden)}
                data-act-tv-knapp={timerKnapp ? "true" : "false"}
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
                <p className="act-brett__wurfstatus act-brett__offenzeile" data-act-tv-offen>
                  OFFENE RUNDE · 6 PUNKTE · ALLE RATEN MIT
                </p>
              ) : null}
              {room.buzzer ? (
                <p className="act-brett__wurfstatus act-brett__buzzerzeile" data-act-tv-buzzer>
                  {room.buzzer.playerName} · {room.buzzer.teamName ?? "Team"} · Uhr steht
                </p>
              ) : null}
              {gesperrteTeams.length > 0 ? (
                <p className="act-brett__wurfstatus act-brett__gesperrt" data-act-tv-gesperrt>
                  Gesperrt: {gesperrteTeams.join(", ")}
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
              {buzzerWertungOffen ? (
                <div className="act-brett__buzzerwertung" data-act-tv-buzzerwertung>
                  <button
                    type="button"
                    className="act-brett__antwort act-brett__antwort--richtig"
                    data-act-tv-buzzer-answer="richtig"
                    disabled={busy}
                    onClick={() => onBuzzerWertung?.("richtig")}
                  >
                    Richtig
                  </button>
                  <button
                    type="button"
                    className="act-brett__antwort"
                    data-act-tv-buzzer-answer="falsch"
                    disabled={busy}
                    onClick={() => onBuzzerWertung?.("falsch")}
                  >
                    Falsch
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : step === "aufloesung" && auflo ? (
        <div
          className={`act-brett__wurfbox act-brett__wurfbox--aufloesung act-brett__wurfbox--aufloesung-${auflo.art}`}
          data-act-tv-step="aufloesung"
          data-act-tv-aufloesung={auflo.art}
          data-act-tv-aufloesung-outcome={auflo.outcome}
          data-act-tv-aufloesung-term={auflo.term.term}
          data-act-tv-aufloesung-gold={auflo.gold ? "true" : "false"}
          data-act-tv-aufloesung-schritte={String(auflo.schritte)}
        >
          <p className="act-brett__wurfkicker">
            {auflo.art === "ok" ? "Auflösung · Richtig" : "Auflösung · 0 Punkte"}
          </p>
          <p className="act-brett__aufloesungsterm" data-act-tv-aufloesung-term-text>
            {auflo.term.term}
          </p>
          <p className="act-brett__aufloesungskat">
            {ACTIVITY_CATEGORY_LABEL[auflo.category]}
          </p>
          <p className="act-brett__wurfstatus" data-act-tv-aufloesung-text>
            {auflo.art === "ok"
              ? `+${auflo.punkte} ${auflo.punkte === 1 ? "Punkt" : "Punkte"} · ${auflo.schritte} ${
                  auflo.schritte === 1 ? "Feld" : "Felder"
                }`
              : auflo.outcome === "zeit"
                ? "Zeit vorbei."
                : auflo.outcome === "fertig"
                  ? "Fertig."
                  : auflo.outcome === "falsch"
                    ? "Falsch."
                    : "Verstoß."}
          </p>
          {auflo.gold && auflo.art === "ok" ? (
            <p className="act-brett__wurfstatus act-brett__aufloesungsgold" data-act-tv-aufloesung-gold-text>
              {auflo.punkte === 6 ? "6-Punkte-Steal" : "Restzeit ≤ 5 s"}
            </p>
          ) : null}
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
                  {turnPlayerRaw ? `${turnPlayerRaw.name} würfelt am Handy.` : "Handy bereit."}
                </p>
              ) : null}
              {step === "laufen" ? (
                <p className="act-brett__wurfstatus" data-act-tv-step="laufen">
                  {turnTeam?.name ?? turnPlayerRaw?.name} läuft {die} {die === 1 ? "Feld" : "Felder"}.
                </p>
              ) : null}
              {step === "feld" ? (
                <p className="act-brett__wurfstatus" data-act-tv-step="feld">
                  {turnTeam?.name ?? turnPlayerRaw?.name} landet auf {zielLabel}.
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

    </div>
  );

  return (
    <div
      className={`act-brett act-brett--spiel${endspurt ? " act-brett--endspurt" : ""}${chor ? ` act-brett--chor-${chor.art}` : ""}`}
      data-act-tv-phase="spiel"
      data-act-brett
      data-act-brett-endspurt={endspurt ? "true" : "false"}
      data-act-chor={chor?.art ?? ""}
      data-act-chor-phase={chorPhase ?? ""}
      data-act-chor-actor={chor?.actorId ?? ""}
      data-act-chor-key={aufloKey}
      data-act-reduziert={reduziert ? "true" : "false"}
      data-act-aufloesung-endsAt={auflo?.endsAt ?? ""}
    >
      {room.jury ? (
        <section
          className="act-brett__jury"
          data-act-tv-jury
          data-act-tv-jury-art="brett"
        >
          <p className="act-brett__jurykicker">Jury · Begriff prüfen</p>
          {room.term ? (
            <p className="act-brett__juryterm" data-act-tv-jury-term>
              {room.term.term}
            </p>
          ) : null}
          <p className="act-brett__jurycat">
            {ACTIVITY_CATEGORY_LABEL[room.jury.category]}
          </p>
          <ul className="act-brett__juryvoters" aria-label="Abgestimmt">
            {room.jury.voters.map((voter) => (
              <li
                key={voter.id}
                className={voter.hasVoted ? "act-brett__juryvoter is-voted" : "act-brett__juryvoter"}
                data-act-tv-jury-voter={voter.name}
                data-voted={voter.hasVoted ? "true" : "false"}
              >
                <span className="act-brett__jurydot" aria-hidden="true" />
                {voter.name}
              </li>
            ))}
          </ul>
          {onJuryOverride ? (
            <div className="act-brett__juryoverride" aria-label="Admin-Override">
              <button
                type="button"
                className="act-brett__juryoverridebtn"
                data-act-tv-jury-override-ok
                disabled={busy}
                onClick={() => onJuryOverride("ok")}
              >
                Admin: OK
              </button>
              <button
                type="button"
                className="act-brett__juryoverridebtn"
                data-act-tv-jury-override-verstoss
                disabled={busy}
                onClick={() => onJuryOverride("verstoss")}
              >
                Admin: Verstoß
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
      {goldAusloeser > 0 && chor?.art !== "verstoss" ? (
        <Funken
          art="goldstaub"
          ausloeser={goldAusloeser}
          seed={chor?.seed ?? 7}
          className="act-brett__goldregen"
        />
      ) : null}
      <header className="act-brett__kopf">
        <div className="act-brett__kopf-links">
          <p data-act-tv-dauer={dauerText}>{dauerText}</p>
        </div>
        <div className="act-brett__kopf-mitte">
          <p className="act-brett__kopfteam" data-act-tv-team>
            {turnTeam ? turnTeam.name : "Gleich geht es los"}
          </p>
          <p className="act-brett__kopfdarsteller" data-act-tv-darsteller>
            {turnPlayerRaw ? `· ${turnPlayerRaw.name}` : ""}
          </p>
        </div>
        <div className="act-brett__kopf-rechts">
          <p
            className={`act-brett__countdown${timerKnapp ? " act-brett__countdown--knapp" : ""}`}
            data-act-tv-countdown={countdownText}
            data-act-tv-countdown-knapp={timerKnapp ? "true" : "false"}
            aria-live="off"
          >
            {countdownText}
          </p>
          {onTonStumm ? (
            <button
              type="button"
              className="act-brett__tonbtn"
              data-act-tv-ton={tonStumm ? "stumm" : "an"}
              aria-pressed={tonStumm}
              onClick={onTonStumm}
            >
              {tonStumm ? "Ton stumm" : "Ton an"}
            </button>
          ) : null}
        </div>
        {error ? (
          <p className="act-brett__fehler" role="alert">
            {error}
          </p>
        ) : null}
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
                      Feld {" "}
                      {Math.max(1, Math.min(zielIndex + 1, Math.round(person.feld ?? 0) + 1))}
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
              {nextPlayer && nextPlayer.id !== turnPlayerRaw?.id ? (
                <p className="act-brett__kontrollsub" data-act-kontroll-danach>
                  Danach: {nextPlayer.name}
                </p>
              ) : null}
            </div>
          </section>
        ) : (
          <div className="act-brett__haupt">
            <div className="act-brett__brettspalte">
              <ActivityBrettLive
                intro={introAktiv}
                spieler={spieler}
                modus="spiel"
                laenge={laenge}
                zielIndex={zielIndex}
                aktivId={turnTeamId}
                zielFeld={zielFeld}
                fokusFeld={fokusFeld}
                endspurt={endspurt}
                mitte={mitte}
              />
            </div>
            <aside className="act-brett__teamtafel" aria-label="Salon-Teams" data-act-teamtafel>
              <h3 className="act-brett__teamtafelkopf">Salon-Teams</h3>
              <ul className="act-brett__teamliste">
                {room.teams.map((team) => {
                  const stand = team.feld ?? 0;
                  const abstand = Math.max(0, zielIndex - stand);
                  const aktiv = team.id === turnTeamId;
                  const farbe: ActivityFarbe = team.color === "rot" ? "rost" : (team.color as ActivityFarbe);
                  return (
                    <li
                      key={team.id}
                      className={
                        aktiv
                          ? "act-brett__teamzeile act-brett__teamzeile--aktiv"
                          : "act-brett__teamzeile"
                      }
                      data-act-teamtafel-team={team.id}
                      data-act-team-feld={stand + 1}
                      data-act-team-abstand={abstand}
                      data-act-team-aktiv={aktiv ? "true" : "false"}
                    >
                      {team.figur ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="act-brett__teamfigur"
                          src={`/art/salon/figur-${team.figur}.webp`}
                          alt=""
                          width={64}
                          height={64}
                          aria-hidden="true"
                        />
                      ) : (
                        <BrettFigur farbe={farbe} className="act-brett__teamfigur" />
                      )}
                      <div className="act-brett__teamtext">
                        <p className="act-brett__teamname">{team.name}</p>
                        <p className="act-brett__teamstand">
                          <span data-act-team-progress>
                            Feld {stand + 1} / {laenge} · {ACTIVITY_FELD_LABEL[activityFeldTyp(stand, laenge)]}
                          </span>
                          <span className="act-brett__teamabstand">
                            {abstand === 0 ? "Im Ziel" : `noch ${abstand} ${abstand === 1 ? "Feld" : "Felder"}`}
                          </span>
                        </p>
                        {room.players.some((player) => player.teamId === team.id) ? (
                          <p className="act-brett__teammitglieder" data-act-team-members>
                            {room.players
                              .filter((player) => player.teamId === team.id)
                              .map((player) => `${player.name} ${player.punkte ?? 0}`)
                              .join(" · ")}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
