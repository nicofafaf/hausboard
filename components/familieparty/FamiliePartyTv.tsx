"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";
import { CITY_EFFECT_MARKS, fieldKindLabel } from "@/lib/familieparty/board";
import { boardJunctionName, boardOutgoingEdges } from "@/lib/familieparty/board-graph";
import { familyMinigameMeta } from "@/lib/familieparty/minigames/catalog";
import { useRoom } from "../spiele/useRoom";
import {
  familiepartyChoiceAction,
  familiepartyTvJunctionAction,
  familiepartyTvSeatAction,
  familiepartyTvZollAction,
} from "@/lib/gameActions";
import FamiliePartyPracticeOffer from "./FamiliePartyPracticeOffer";
import { FamiliePartyHand } from "@/components/familieparty/FamiliePartyHand";
import { FamiliePartyShop } from "@/components/familieparty/FamiliePartyShop";
import HandkartenReveal from "@/components/familieparty/HandkartenReveal";
import FpFigur from "@/components/familieparty/FpFigur";
import { BrandCorner } from "@/components/brand";
import RaceStage from "./RaceStage";
import SchleuseStage from "./schleuse/SchleuseStage";
import { FlagshipStage } from "./tvstage/FlagshipStage";
import { MinispielStart } from "./tvstage/Uebergang";
import { kategorieVon } from "@/lib/familieparty/minigames/kategorien";
import { uebersetzeTvView } from "@/lib/familieparty/minigames/i18n";
import { MinispielErgebnis, Rundenstart, Zwischenstand } from "./tvstage/Ablauf";
import HeilbronnStage from "./HeilbronnStage";
import RecordTone from "./RecordTone";
import ZugSequenz from "./ZugSequenz";
import dynamic from "next/dynamic";
import BrettPlatzhalter from "./brett3d/BrettPlatzhalter";
import FeedbackSchalter from "./FeedbackSchalter";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import Figur from "@/components/game/juice/Figur";
import { BUEHNEN_PLAETZE } from "@/lib/game/figuren";

// Das 3D-Brett (BrettScene mit three) braucht nur die Bühne, nicht der
// Startbildschirm und nicht die 2D-Ansichten. Deshalb als eigenes Paket
// nachladen; der ruhige Platzhalter hält die Fläche in derselben Größe.
const BrettLive = dynamic(() => import("./brett3d/BrettLive"), {
  ssr: false,
  loading: () => <BrettPlatzhalter />,
});
import { useFeedback } from "./useFeedback";
import { spieleKlang, teppichHoehe } from "./klang-spiel";
import { armHausAudio, spieleHausTon } from "@/lib/audio/toene";
import { zahlungsAnteil, zaehlwert, ZUG_SCHRITT_MS, ZUG_WURF_MS } from "@/lib/familieparty/zug-sequenz";
import { zahlRichtung } from "@/lib/familieparty/stage-feedback";
import { useZugLauf } from "./useZugLauf";
import { useTvFocus } from "./useTvFocus";
import FigurBuehne from "@/components/figur/FigurBuehne";
import FigurSvg from "@/components/figur/FigurSvg";
import { figurAusPerson } from "@/lib/figur";
import { spieleSiegFanfare } from "./siegFanfare";

import { Icon, Karte, Laden, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function totalKeys(keys: PublicFamiliePartyState["keys"][string] | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

function CityBoard({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  const board = fp.board;
  const boardRef = useRef<HTMLDivElement | null>(null);
  const fieldsRef = useRef(new Map<string, HTMLLIElement>());
  const [edges, setEdges] = useState<{ from: string; to: string; shortcut: boolean; d: string }[]>([]);
  const [edgeSize, setEdgeSize] = useState({ width: 0, height: 0 });
  const [step, setStep] = useState<{ playerId: string; position: number } | null>(null);
  const lastMove = fp.lastMove;
  const moveKey = lastMove ? `${lastMove.playerId}:${lastMove.from}:${lastMove.path.join(".")}` : null;
  const currentPosition = fp.turnId ? (fp.positions[fp.turnId] ?? 0) : null;

  useEffect(() => {
    if (!lastMove || lastMove.path.length === 0) return;
    let index = 0;
    let timer: number | null = null;
    // Erst würfeln, dann laufen: dieselbe Uhr wie die Sequenz über der Bühne.
    setStep({ playerId: lastMove.playerId, position: lastMove.from });
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        if (index >= lastMove.path.length) {
          if (timer !== null) window.clearInterval(timer);
          setStep(null);
          return;
        }
        setStep({ playerId: lastMove.playerId, position: lastMove.path[index] });
        index += 1;
      }, ZUG_SCHRITT_MS);
    }, ZUG_WURF_MS);
    return () => {
      window.clearTimeout(start);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [moveKey]);

  useEffect(() => {
    const root = boardRef.current;
    if (!root || !board) return;
    const update = () => {
      const rootBox = root.getBoundingClientRect();
      const lines: { from: string; to: string; shortcut: boolean; d: string }[] = [];
      for (const path of board.paths) {
        const from = fieldsRef.current.get(path.from)?.getBoundingClientRect();
        const to = fieldsRef.current.get(path.to)?.getBoundingClientRect();
        if (!from || !to) continue;
        const x1 = from.left + from.width / 2 - rootBox.left;
        const y1 = from.top + from.height / 2 - rootBox.top;
        const x2 = to.left + to.width / 2 - rootBox.left;
        const y2 = to.top + to.height / 2 - rootBox.top;
        const bend = path.kind === "shortcut" ? Math.min(38, Math.abs(x2 - x1) * 0.12) : 0;
        lines.push({
          from: path.from,
          to: path.to,
          shortcut: path.kind === "shortcut",
          d: `M ${x1} ${y1} Q ${(x1 + x2) / 2} ${(y1 + y2) / 2 - bend} ${x2} ${y2}`,
        });
      }
      setEdges(lines);
      setEdgeSize({ width: rootBox.width, height: rootBox.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    for (const node of fieldsRef.current.values()) observer.observe(node);
    return () => observer.disconnect();
  }, [board?.paths.length, fp.positions, room.players.length]);

  useEffect(() => {
    if (currentPosition === null) return;
    const node = boardRef.current?.querySelector(`[data-field="${currentPosition}"]`);
    node?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [currentPosition]);

  if (!board) return null;

  const positionOf = (playerId: string) =>
    step?.playerId === playerId ? step.position : (fp.positions[playerId] ?? 0);

  return (
    <div className="fp-board" aria-label={s("Stadtkarte")} ref={boardRef}>
      <BrandCorner className="fp-brandcorner" />
      <div className="fp-board__legend">
        {board.quarters.map((quarter) => (
          <span key={quarter.id} className={`fp-quarter fp-quarter--${quarter.id}`}>
            {quarter.name}
          </span>
        ))}
      </div>
      <div className="fp-board__canvas">
        <svg
          className="fp-board__edges"
          viewBox={`0 0 ${Math.max(1, edgeSize.width)} ${Math.max(1, edgeSize.height)}`}
          preserveAspectRatio="none"
          aria-hidden
        >
          {edges.map((edge) => (
            <path
              key={`${edge.from}-${edge.to}`}
              d={edge.d}
              className={edge.shortcut ? "is-shortcut" : "is-path"}
            />
          ))}
        </svg>
        <ol className="fp-board__grid">
          {board.fields.map((field) => {
            const people = room.players.filter((player) => positionOf(player.id) === field.index);
            const outgoing = board.paths.filter((path) => path.from === field.id);
            const shortcut = board.shortcuts.find((entry) => entry.from === field.id);
            const destination = shortcut
              ? board.fields.find((entry) => entry.id === shortcut.to)?.name
              : null;
            const isCurrent = currentPosition === field.index;
            return (
              <li
                key={field.id}
                data-field={field.index}
                ref={(node) => {
                  if (node) fieldsRef.current.set(field.id, node);
                  else fieldsRef.current.delete(field.id);
                }}
                className={[
                  "fp-field",
                  `fp-field--${field.kind}`,
                  `fp-field--q-${field.quarter}`,
                  isCurrent ? "is-current" : "",
                  field.effect === "gabelung" ? "is-junction" : "",
                  field.kind === "sluice" ? "is-finale" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-label={s("Feld {n}: {name}, {kind}", { n: field.index + 1, name: s(field.name), kind: fieldKindLabel(field.kind) })}
              >
                <span className="fp-field__number">{field.index + 1}</span>
                <span className="fp-field__name">{field.name}</span>
                <span className="fp-field__kind">
                  {s(field.effect === "gabelung" ? "Gabelung" : fieldKindLabel(field.kind))}
                </span>
                {outgoing.length > 1 ? (
                  <span className="fp-field__fork">
                    {outgoing
                      .map((path) => board.fields.find((entry) => entry.id === path.to)?.name ?? path.to)
                      .join(" / ")}
                  </span>
                ) : shortcut && destination ? (
                  <span className="fp-field__shortcut">{s("Abkürzung")} <Icon name="chevron-right" size={14} /> {destination}</span>
                ) : null}
                {people.length > 0 ? (
                  <span className="fp-field__people" aria-label={s("Hier: {x}", { x: people.map((player) => player.name).join(", ") })}>
                    {people.map((player) => {
                      const leader = fp.leaderIds.includes(player.id);
                      return (
                        <span
                          key={player.id}
                          className={[
                            "fp-token",
                            leader ? "is-leader" : "",
                            player.id === fp.turnId ? "is-turn" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          title={player.name}
                        >
                          <FpFigur name={player.name} seed={player.id} size={24} />
                          {leader ? (
                            <span className="fp-token__lantern" aria-label={s("Laterne")}>
                              <Icon name="sun" size={12} variant="filled" />
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function TvJunction({
  fp,
  code,
  hostId,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  hostId: string;
}) {
  const s = sFuer(useSprache());
  const junction = fp.junction;
  const [selected, setSelected] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const targetButtons = () =>
    Array.from(sectionRef.current?.querySelectorAll<HTMLButtonElement>(".fp-junction__target") ?? []);
  const options = junction?.options ?? [];
  const canChoose = Boolean(
    junction && (fp.tvPlayerId === junction.playerId || (!fp.tvPlayerId && hostId === junction.playerId)),
  );

  useEffect(() => {
    setSelected(0);
  }, [junction?.nodeId, junction?.playerId]);

  useEffect(() => {
    if (!canChoose || options.length === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const forward = event.key === "ArrowRight";
        setSelected((current) => {
          const next = (current + (forward ? 1 : -1) + options.length) % options.length;
          targetButtons()[next]?.focus();
          return next;
        });
      } else if (event.key === "Enter") {
        event.preventDefault();
        targetButtons()[selected]?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canChoose, options.length, selected]);

  if (!junction) return null;
  return (
    <section ref={sectionRef} className="fp-junction fp-junction--tv" aria-live="assertive" aria-label={s("Wegwahl am TV")}>
      <div className="fp-junction__head">
        <p className="fp-tv__kicker">{s("Gabelung")}</p>
        <h2>{boardJunctionName(junction.nodeId)}</h2>
        <p>
          {canChoose ? s("Weg wählen, Enter bestätigt.") : s("Die aktive Person wählt am Handy.")}
        </p>
      </div>
      <div className="fp-junction__targets">
        {options.map((option, index) => {
          const edge = boardOutgoingEdges(junction.nodeId).find((entry) => entry.to === option.to);
          const route = edge?.route ?? (option.shortcut ? "Abkürzung" : "Hauptweg");
          const folge = edge?.consequence ?? "";
          return (
            <form key={option.to} action={familiepartyTvJunctionAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="to" value={option.to} />
              <SekundaerKnopf
                type="submit"
                className={`fp-junction__target${selected === index ? " is-selected" : ""}`}
                onClick={() => setSelected(index)}
                disabled={!canChoose}
              >
                <span className="fp-junction__label">{option.label.split(", ").map((teil) => s(teil)).join(", ")}</span>
                <span className="fp-junction__meta">
                  {s(route)} · {option.cost > 0 ? s("{n} Ruhm", { n: option.cost }) : s("kostenlos")}
                </span>
                {folge ? <span className="fp-junction__meta">{s(folge)}</span> : null}
              </SekundaerKnopf>
            </form>
          );
        })}
      </div>
    </section>
  );
}

function DuelSymbol({ symbol }: { symbol: string }) {
  if (symbol === "stern") {
    return <Icon name="star" size={44} variant="filled" />;
  }
  return (
    <span
      className={`fp-duel-shape fp-duel-shape--${symbol === "dreieck" ? "dreieck" : "kreis"}`}
      aria-hidden
    />
  );
}

function useTvClock(active: boolean): number {
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setClock(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [active]);
  return clock;
}

function DuelStage({ fp, now }: { fp: PublicFamiliePartyState; now: number }) {
  const s = sFuer(useSprache());
  const duel = fp.duel;
  const result = fp.lastDuel;
  const clock = useTvClock(Boolean(duel));
  const [basis] = useState(() => ({ server: now, client: Date.now() }));
  if (!duel) {
    if (!result) return null;
    return (
      <section className="fp-duel fp-duel--tv-done" aria-live="polite">
        <p className="fp-duel__kicker">{s("Duell beendet")}</p>
        <div className="fp-duel__names">
          <strong>{result.challengerName}</strong>
          <span aria-hidden>{s("gegen")}</span>
          <strong>{result.targetName}</strong>
        </div>
        <p className="fp-duel__message">{s(result.message ?? "")}</p>
      </section>
    );
  }
  const jetzt = basis.server + (clock - basis.client);
  const winsChallenger = duel.wins[duel.challengerId] ?? 0;
  const winsTarget = duel.wins[duel.targetId] ?? 0;
  const signal = duel.signalAt !== null && jetzt >= duel.signalAt;
  return (
    <section
      className={`fp-duel fp-duel--live${duel.phase === "ergebnis" && !duel.roundDraw ? " is-treffer" : ""}`}
      aria-live="assertive"
      aria-label={s("Duell am Feld")}
    >
      <header className="fp-duel__head">
        <p className="fp-duel__kicker">
          {s("Duell · Best of 3 · Einsatz {n} Ruhm", { n: duel.stake })}
        </p>
        <p className="fp-duel__round">
          {s("Runde {n}", { n: duel.round })}
          {duel.round > duel.roundsTotal ? s(" · Entscheidungsrunde") : s(" von {n}", { n: duel.roundsTotal })}
        </p>
      </header>
      <div className="fp-duel__names">
        <strong>{duel.challengerName}</strong>
        <span className="fp-duel__score" aria-label={s("Stand {a} zu {b}", { a: winsChallenger, b: winsTarget })}>
          {winsChallenger} : {winsTarget}
        </span>
        <strong>{duel.targetName}</strong>
      </div>

      {duel.phase === "bereit" ? (
        <div className="fp-duel__phase">
          <p className="fp-duel__phase-title">{s("Bereit?")}</p>
          <div className="fp-duel__ready">
            <span className={duel.ready[duel.challengerId] ? "is-ready" : ""}>
              {duel.ready[duel.challengerId] ? (
                <Icon name="check" size={20} variant="filled" />
              ) : (
                <span className="fp-duel__ready-dot" aria-hidden />
              )}{" "}
              {duel.challengerName}
            </span>
            <span className={duel.ready[duel.targetId] ? "is-ready" : ""}>
              {duel.ready[duel.targetId] ? (
                <Icon name="check" size={20} variant="filled" />
              ) : (
                <span className="fp-duel__ready-dot" aria-hidden />
              )}{" "}
              {duel.targetName}
            </span>
          </div>
          <p className="fp-duel__clock">{s("Noch {n} s", { n: secondsLeft(duel.readyEndsAt, jetzt) })}</p>
        </div>
      ) : null}

      {duel.phase === "countdown" ? (
        <div className="fp-duel__phase">
          <p className="fp-duel__phase-title">{s("Gleich geht es los")}</p>
          <p className="fp-duel__count" aria-label={s("Countdown")}>
            {Math.max(1, Math.ceil((duel.countdownEndsAt - jetzt) / 1000))}
          </p>
        </div>
      ) : null}

      {duel.phase === "spiel" ? (
        <div className="fp-duel__phase">
          <p className="fp-duel__game">{s(duel.currentGameName ?? "")}</p>
          <p className="fp-duel__instruction">{s(duel.instruction ?? "")}</p>
          {duel.currentGameId === "reaktion" ? (
            <div className={`fp-duel__signal${signal ? " is-on" : ""}`}>
              {signal ? s("JETZT") : s("Warte auf das Signal")}
            </div>
          ) : null}
          {duel.currentGameId === "folge" ? (
            <div className="fp-duel__sequence" aria-label={s("Tippfolge")}>
              {duel.sequence.map((symbol, index) => (
                <span key={index}>
                  <DuelSymbol symbol={symbol} />
                </span>
              ))}
            </div>
          ) : null}
          {duel.currentGameId === "takt" ? (
            <div className="fp-duel__takt">
              <span>2,0 s</span>
              <p>{s("Am Handy halten und im richtigen Moment loslassen.")}</p>
            </div>
          ) : null}
          <p className="fp-duel__clock">{s("Noch {n} s", { n: secondsLeft(duel.endsAt ?? jetzt, jetzt) })}</p>
        </div>
      ) : null}

      {duel.phase === "ergebnis" ? (
        <div className="fp-duel__phase">
          <p className="fp-duel__phase-title">
            {duel.roundDraw
              ? s("Gleichstand")
              : s("{name} gewinnt Runde {n}", { name: duel.roundWinnerName ?? s("Jemand"), n: duel.round })}
          </p>
          <p className="fp-duel__clock">{s("Weiter …")}</p>
        </div>
      ) : null}

      {duel.phase === "entschieden" ? (
        <div className="fp-duel__phase fp-duel__phase--winner">
          <Karte as="div" className="fp-duel__card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/familieparty/cards/sonder-duell.svg" alt="" className="fp-duel__icon" />
            <div className="fp-duel__cardtext">
              <p className="fp-duel__cardtitle">{s("Duellkarte")}</p>
              <p>{s("Best of 3 · Einsatz {n} Ruhm. Der Sieger nimmt den Einsatz.", { n: duel.stake })}</p>
            </div>
          </Karte>
          <p className="fp-duel__winner">{duel.winnerName ?? s("Jemand")}</p>
          <p className="fp-duel__message">{s(duel.message ?? "")}</p>
        </div>
      ) : null}
    </section>
  );
}

function secondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function FinaleStage({ fp, now }: { fp: PublicFamiliePartyState; now: number }) {
  const s = sFuer(useSprache());
  const finale = fp.finale;
  if (!finale) return null;
  const open = finale.window ? now >= finale.window.start && now <= finale.window.end : false;
  return (
    <section className="fp-finale" aria-live="polite" aria-label={s("Finale an der Schleuse Horkheim")}>
      <header className="fp-finale__head">
        <div>
          <p className="fp-finale__kicker">{s("Finale · Schleuse Horkheim")}</p>
          <h2>{s("Schleusentor")}</h2>
        </div>
        <p className="fp-finale__clock">
          {finale.turnEndsAt ? s("Noch {n} s", { n: secondsLeft(finale.turnEndsAt, now) }) : s("Ergebnis")}
        </p>
      </header>
      <p className="fp-finale__lead">
        {s("{name} ist am Tor · Durchgang {a} von {b}", { name: finale.currentName ?? s("Niemand"), a: Math.min(finale.gate + 1, finale.gates), b: finale.gates })}
      </p>
      <div className={`fp-finale__gate ${open ? "is-open" : ""}`} aria-label={s("Timing-Fenster")}>
        <div className="fp-finale__gatebar">
          <span className="fp-finale__gatefill" />
          {finale.window ? (
            <span
              className="fp-finale__target"
              style={{
                left: `${Math.max(0, Math.min(100, ((finale.window.start - now) / 4000) * 100 + 50))}%`,
                width: `${Math.max(8, Math.min(40, ((finale.window.end - finale.window.start) / 4000) * 100))}%`,
              }}
            />
          ) : null}
        </div>
        <strong>{open ? s("JETZT") : s("Warten")}</strong>
        <small>{s("Das Fenster wird mit jedem Durchgang enger.")}</small>
      </div>
      {finale.retryPending ? (
        <p className="fp-finale__retry">
          {s("Verpasst.")} {finale.currentHasMarker ? s("Die Schleusen-Marke öffnet einen zweiten Versuch.") : s("Keine Marke im Gepäck.")}
        </p>
      ) : null}
      <ol className="fp-finale__order">
        {finale.order.map((row, index) => (
          <li key={row.playerId} className={row.isCurrent ? "is-current" : ""}>
            <span>{index + 1}.</span>
            <strong>{row.name}</strong>
            <span>{s("{n} Schlüssel", { n: row.keys })}</span>
            <span>{s("{n} Treffer", { n: row.hits })}</span>
            {row.hasMarker ? <span className="fp-finale__marker">{s("Marke")}</span> : null}
          </li>
        ))}
      </ol>
      {finale.lastAttempt ? (
        <p className="fp-finale__last">
          {finale.lastAttempt.name}: {finale.lastAttempt.auto ? s("automatisch verpasst") : finale.lastAttempt.hit ? s("Treffer") : s("verpasst")}
        </p>
      ) : null}
    </section>
  );
}

/** Kategorie in einem Wort, wie sie am TV steht. */
function kategorieLabel(gameId: string): string {
  const art = kategorieVon(gameId);
  return art === "glueck" ? "Glück" : art === "wissen" ? "Wissen" : "Geschick";
}

/** Konfetti in Messing: feste, ruhige Bahnen ohne Zufall und ohne Neon. */
const KONFETTI_BAHNEN = Array.from({ length: 32 }, (_, index) => {
  const links = (index * 37 + 11) % 100;
  const verzoegerung = ((index * 53) % 180) / 100;
  const dauer = 3.6 + ((index * 29) % 120) / 100;
  const drift = ((index * 17) % 80) - 40;
  const groesse = 8 + (index % 3) * 3;
  return { links, verzoegerung, dauer, drift, groesse, ton: index % 3 };
});

function ResultStage({
  fp,
  room,
  feier,
  onSkip,
}: {
  fp: PublicFamiliePartyState;
  room: PublicRoom;
  feier: boolean;
  onSkip: () => void;
}) {
  const s = sFuer(useSprache());
  const result = fp.result;
  if (!result) return null;
  const podium = [2, 1, 3]
    .map((place) => result.rows.find((row) => row.place === place))
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
  const rangliste = [...result.rows].sort((a, b) => a.place - b.place || a.name.localeCompare(b.name, "de"));
  const figurOf = (playerId: string) =>
    figurAusPerson(room.players.find((player) => player.id === playerId) ?? null);
  return (
    <section
      className={`fp-result fp-result--podium fp-result--sieg${feier ? " is-feier" : " is-rangliste"}`}
      aria-live="polite"
      aria-label={s("Siegerehrung")}
      data-fp-siegerehrung
      data-fp-sieg-modus={feier ? "feier" : "rangliste"}
      onPointerDown={() => {
        if (feier) onSkip();
      }}
    >
      {feier ? (
        <div className="fp-konfetti" data-fp-konfetti aria-hidden="true">
          {KONFETTI_BAHNEN.map((bahn, index) => (
            <span
              key={index}
              className={`fp-konfetti__stueck is-ton-${bahn.ton}`}
              style={
                {
                  "--fp-kx": `${bahn.links}%`,
                  "--fp-kd": `${bahn.drift}px`,
                  "--fp-kw": `${bahn.groesse}px`,
                  "--fp-kv": `${bahn.verzoegerung}s`,
                  "--fp-kl": `${bahn.dauer}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}
      <header className="fp-result__head">
        <p className="fp-result__kicker">{s("Siegerehrung · Schleuse Horkheim")}</p>
        <h2>{result.winnerNames.join(" & ") || s("Kein Sieger")}</h2>
        <p>{result.solution}</p>
      </header>
      {feier ? (
      <div className="fp-podium">
        <FigurBuehne
          className="fp-podium__stage"
          label={s("Podium mit {n} Figuren", { n: podium.length })}
          figuren={podium.map((row) => ({
            id: row.playerId,
            figur: figurOf(row.playerId),
            pose: "jubeln",
            place: row.place - 1,
          }))}
        />
        <ol className="fp-podium__places" aria-label={s("Podium")}>
          {podium.map((row) => (
            <li key={row.playerId} className={`fp-podium__place is-${row.place}`}>
              <span className="fp-podium__rank">{row.place}.</span>
              <strong className="fp-podium__name">{row.name}</strong>
              <span className="fp-podium__points">
                {row.finalPoints === 1 ? s("{n} Punkt", { n: row.finalPoints }) : s("{n} Punkte", { n: row.finalPoints })}
              </span>
              <span className="fp-podium__coins">{s("{n} Ruhm", { n: row.coins })}</span>
              <span className="fp-podium__stars">
                {row.stars === 1 ? s("{n} Stern", { n: row.stars }) : s("{n} Sterne", { n: row.stars })}
              </span>
            </li>
          ))}
        </ol>
      </div>
      ) : (
        <ol className="fp-result__list fp-sieg__rangliste" data-fp-rangliste aria-label={s("Endrangliste")}>
          {rangliste.map((row) => (
            <li
              key={row.playerId}
              className={row.winner ? "is-winner" : undefined}
              data-fp-rang={row.place}
              data-fp-rang-name={row.name}
            >
              <span className="fp-result__place">{row.place}.</span>
              <span className="fp-sieg__figur" aria-hidden="true">
                <FigurSvg figur={figurOf(row.playerId)} pose="jubeln" />
              </span>
              <span className="fp-result__name">{row.name}</span>
              <span className="fp-result__stats">
                {s("{p} Punkte · {c} Ruhm · {s} Sterne", { p: row.finalPoints, c: row.coins, s: row.stars })}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="fp-result__salon" data-fp-podium-figuren aria-hidden="true">
        {BUEHNEN_PLAETZE.slice(0, 3).map((platz, i) => (
          <span key={platz.figur} className={`fp-result__salonfigur fp-result__salonfigur--${i + 1}`} data-fp-figur={platz.figur}>
            <Figur figur={platz.figur} zustand="SIEG_FREUDE" groesse={86} />
          </span>
        ))}
      </div>
      {feier ? (
        <p className="fp-result__hint fp-sieg__skip" data-fp-skip-hinweis>
          {s("Tippen zum Überspringen")}
        </p>
      ) : (
        <p className="fp-result__hint">{s("Zurück zum Menü am Handy.")}</p>
      )}
    </section>
  );
}

const END_BONUS_MS = 2_500;

function EndBonusStage({ fp, now }: { fp: PublicFamiliePartyState; now: number }) {
  const s = sFuer(useSprache());
  const bonuses = fp.endBonuses ?? [];
  const clock = useTvClock(bonuses.length > 0);
  const [basis] = useState(() => ({ server: now, client: Date.now() }));
  if (bonuses.length === 0) return null;
  const start = fp.endBonusesAt ?? basis.server;
  const elapsed = Math.max(0, basis.server + (clock - basis.client) - start);
  const index = Math.floor(elapsed / END_BONUS_MS);
  if (index >= bonuses.length) return null;
  const bonus = bonuses[index];
  return (
    <section className="fp-awards fp-endbonus" aria-live="polite" aria-label={s("Endbonus: {x}", { x: s(bonus.title) })}>
      <p className="fp-awards__kicker">
        {s("Endbonus {a} von {b}", { a: index + 1, b: bonuses.length })}
      </p>
      <p className="fp-endbonus__stars">{s("+{n} Stern", { n: bonus.stars })}</p>
      <h2>{s(bonus.title)}</h2>
      <p className="fp-awards__names">{bonus.winnerNames.join(" & ")}</p>
      <p className="fp-awards__value">
        {bonus.value} {s(bonus.unit)}
      </p>
      <p className="fp-awards__sub">{s(bonus.subtitle)}</p>
      <div className="fp-awards__dots" aria-hidden>
        {bonuses.map((entry, dot) => (
          <span key={entry.id} className={dot === index ? "is-active" : ""} />
        ))}
      </div>
    </section>
  );
}

function ChoiceStage({ fp, now, code }: { fp: PublicFamiliePartyState; now: number; code: string }) {
  const s = sFuer(useSprache());
  const game = fp.minigame;
  const [selected, setSelected] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const choiceCards = () =>
    Array.from(formRef.current?.querySelectorAll<HTMLButtonElement>(".fp-choice__card") ?? []);
  const choiceCount = game?.choices.length ?? 0;

  useEffect(() => {
    if (choiceCount === 0) return;
    choiceCards()[0]?.focus();
  }, [choiceCount]);

  useEffect(() => {
    if (choiceCount === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const step = event.key === "ArrowRight" ? 1 : -1;
        setSelected((current) => {
          const next = (current + step + choiceCount) % choiceCount;
          choiceCards()[next]?.focus();
          return next;
        });
      } else if (event.key === "Enter") {
        event.preventDefault();
        choiceCards()[selected]?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choiceCount, selected]);

  if (!game || choiceCount === 0) return null;

  return (
    <section className="fp-game fp-choice" aria-live="polite" aria-label={s("Kartenwahl")}>
      <header className="fp-game__head">
        <div>
          <p className="fp-game__kicker">{s("Minispiel · Kartenwahl")}</p>
          <h2>{s("Wähle eine Karte")}</h2>
        </div>
        <p className="fp-game__clock">{s("Noch {n} s", { n: secondsLeft(game.choiceEndsAt ?? now, now) })}</p>
      </header>
      <p className="fp-game__instruction">
        <strong>{game.chooserName ?? s("Die aktive Person")}</strong>{" "}
        {s("wählt. Pfeiltasten und Enter; nach 8 Sekunden liegt Karte 1.")}
      </p>
      <FamiliePartyHand
        cardIds={game.choices.map((choice) => `verdeckt-${choice.index}`)}
        label={s("Drei verdeckte Karten")}
        faceDown
        captions={game.choices.map((choice) =>
          s(choice.reward === "duell" ? "Duell" : "Punkte"),
        )}
      />
      <form ref={formRef} action={familiepartyChoiceAction} className="fp-choice__cards">
        <input type="hidden" name="code" value={code} />
        {game.choices.map((choice, index) => (
          <SekundaerKnopf
            key={choice.index}
            type="submit"
            name="index"
            value={choice.index}
            className={`fp-choice__card${selected === index ? " is-selected" : ""}`}
            onClick={() => setSelected(index)}
          >
            <span className="fp-choice__form">{s(choice.form === "time" ? "Zeit" : choice.form === "race" ? "Rennen" : choice.form === "survival" ? "Überleben" : "Schätzen")}</span>
            <strong>{s("{n} Sekunden", { n: choice.durationSec })}</strong>
            <span className="fp-choice__reward">
              {s(choice.reward === "duell" ? "Duell" : "Punkte")}
            </span>
          </SekundaerKnopf>
        ))}
      </form>
    </section>
  );
}

const FLAGSHIP_TV_IDS: ReadonlySet<string> = new Set([
  "schleusenwaerter",
  "glockentakt",
  "basstakt",
  "blitzduell",
  "blindstopp",
  // Runde BD: die fünf neuen Spiele der Bibliothek.
  "spurfolge",
  "gleichklang",
  "halteband",
  "signalwechsel",
  "saatkorb",
]);

function MinigameStage({ fp, now, code }: { fp: PublicFamiliePartyState; now: number; code: string }) {
  const s = sFuer(useSprache());
  const game = fp.minigame;
  if (!game) return null;
  const tv = uebersetzeTvView(game.tv, s);
  const inPractice = game.status === "uebung";
  const countdown =
    (game.status === "lauf" || game.status === "uebung") && now < game.countdownEndsAt;
  const meta = familyMinigameMeta(game.gameId);
  const timeLeft = Math.max(0, game.endsAt - now);
  const timeTotal = Math.max(1, game.endsAt - game.countdownEndsAt);
  const timePercent = Math.max(0, Math.min(100, (timeLeft / timeTotal) * 100));
  const showTimeBar =
    meta.form === "time" &&
    !tv?.sluice &&
    !tv?.scene &&
    !countdown &&
    (game.status === "lauf" || game.status === "uebung") &&
    !game.practice?.result;
  return (
    <section
      className={`fp-game${tv && !tv.scene && !tv.race && !tv.sluice && tv.cells.length > 0 ? " fp-game--grid" : ""}`}
      aria-live="polite"
      aria-label={s("Minispiel {x}", { x: s(game.title) })}
    >
      {game.tv?.sluice ? null : (
      <header className="fp-game__head">
        <div>
          <p className="fp-game__kicker">
            {s("Minispiel")} · {s(game.mode === "team" ? "Team" : game.mode === "duel" ? "Duell" : "Jeder gegen jeden")} ·{" "}
            {s(game.status === "angebot"
              ? "Übungsangebot"
              : game.status === "uebung"
                ? "Übung"
                : game.status === "wetten"
                  ? "Wetten"
                  : game.status === "lauf"
                    ? (countdown ? "Countdown" : "Aufgabe")
                    : "Auswertung")}
          </p>
          <h2>{s(game.title)}</h2>
          {/* Runde BE: ruhiger Kopf wie auf den Bühnen: wer dran ist und der Stand. */}
          <p className="fp-game__meta">
            {fp.turnName ? s("Am Zug: {x}", { x: fp.turnName }) : s("Alle spielen")} · {s("Runde {a} von {b}", { a: fp.round, b: fp.totalRounds })} ·{" "}
            {(tv?.players ?? []).map((row) => `${row.name} ${fp.coins[row.playerId] ?? 0}`).join(" · ")}
          </p>
        </div>
        <p className="fp-game__clock">
          {game.status === "angebot"
            ? s("Noch {n} s", { n: secondsLeft(game.offerEndsAt ?? now, now) })
            : game.status === "uebung"
              ? game.practice?.result
                ? s("Übung vorbei")
                : countdown
                  ? s("Start in {n}", { n: secondsLeft(game.countdownEndsAt, now) })
                  : s("Noch {n} s", { n: secondsLeft(game.endsAt, now) })
              : game.status === "wetten"
                ? s("Noch {n} s", { n: secondsLeft(game.bettingEndsAt, now) })
                : game.status === "lauf"
                  ? countdown
                    ? s("Start in {n}", { n: secondsLeft(game.countdownEndsAt, now) })
                    : s("Noch {n} s", { n: secondsLeft(game.endsAt, now) })
                  : s("Ergebnis")}
        </p>
      </header>
      )}

      {fp.lastCard && fp.lastField?.card ? (
        <div className="fp-event-banner" aria-live="polite">
          <span>{s("Ereigniskarte")}</span>
          <strong>{fp.lastCard.title}</strong>
          <small>{s(fp.lastCard.text)}</small>
        </div>
      ) : null}

      {inPractice && !game.tv?.sluice ? (
        <p className="fp-practice-band" role="status">
          {s("Übung · zählt nicht")}
        </p>
      ) : null}

      {showTimeBar ? (
        <div
          className="fp-game__timebar"
          role="progressbar"
          aria-label={s("Zeit")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(timePercent)}
        >
          <span style={{ width: `${timePercent}%` }} />
        </div>
      ) : null}

      {game.status === "angebot" ? (
        <FamiliePartyPracticeOffer gameId={game.gameId} code={code} view="tv" />
      ) : null}

      {game.status === "wetten" ? (
        <>
          <p className="fp-game__instruction">
            {s("{form} · Am Handy auf eine Person wetten · Einsatz 1 bis 10 Ruhm.", { form: s(game.form === "time" ? "Zeitspiel" : game.form === "race" ? "Rennen" : game.form === "survival" ? "Überleben" : "Schätzen") })}
          </p>
          <ul className="fp-game__entrants">
            {game.entrants.map((entry, index) => (
              <li key={entry.id}>
                <span>{index + 1}.</span>
                <strong>{entry.name}</strong>
                <small>{s("Quote {x}", { x: entry.odds.toFixed(1).replace(".", ",") })}</small>
              </li>
            ))}
          </ul>
          {game.bets.length > 0 ? (
            <ul className="fp-game__bets">
              {game.bets.map((bet) => (
                <li key={bet.playerId}>
                  {s("{name}: {stake} auf {pick} · Quote {odds}", { name: bet.playerName, stake: bet.stake, pick: bet.pickName, odds: bet.odds.toFixed(1).replace(".", ",") })}
                  {bet.payout !== null ? s(" · {n} Ruhm", { n: bet.payout }) : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="fp-game__hint">{s("Noch keine Wette. Das Handy bleibt bei dir.")}</p>
          )}
        </>
      ) : tv && !(inPractice && game.practice?.result) ? (
        tv.scene ? (
          <>
            {/* Im Ergebnis tragen die Rangliste und die Auflösung den Sieger.
                Die große Bühne würde die Zeilen sonst unter die Rangliste schieben. */}
            {game.status === "ergebnis" ? null : <HeilbronnStage view={tv} />}
            {countdown ? (
              <p className="fp-game__countdown" aria-live="assertive">
                {secondsLeft(game.countdownEndsAt, now)}
              </p>
            ) : null}
            {!countdown && tv.solution ? <p className="fp-game__solution">{s("Auflösung: {x}", { x: s(tv.solution) })}</p> : null}
          </>
        ) : tv.sluice ? (
          <SchleuseStage
            view={tv.sluice}
            phase={game.status === "ergebnis" ? "result" : countdown ? "countdown" : "task"}
            countdown={countdown ? secondsLeft(game.countdownEndsAt, now) : null}
            inPractice={inPractice}
            code={code}
          />
        ) : FLAGSHIP_TV_IDS.has(game.gameId) ? (
          <FlagshipStage
            view={tv}
            phase={game.status === "ergebnis" ? "result" : countdown ? "countdown" : "task"}
            countdown={countdown ? secondsLeft(game.countdownEndsAt, now) : null}
          />
        ) : (
        <>
          {!tv.race && game.status !== "ergebnis" ? (
            <p className="fp-game__instruction">{s(tv.instruction)}</p>
          ) : null}
          {!tv.race && game.status !== "ergebnis" && tv.detail ? (
            <p className="fp-game__detail">{s(tv.detail)}</p>
          ) : null}
          {tv.race ? (
            <RaceStage
              race={tv.race}
              code={code}
              phase={countdown ? "countdown" : game.status === "ergebnis" ? "result" : "task"}
              countdown={countdown ? secondsLeft(game.countdownEndsAt, now) : null}
              result={game.result}
              tvPlayerId={fp.tvPlayerId}
              tvPlayerName={fp.tvPlayerName}
            />
          ) : countdown ? (
            <MinispielStart
              titel={game.title}
              spieler={tv.players.map((row) => row.name)}
              zahl={secondsLeft(game.countdownEndsAt, now)}
              kategorie={kategorieLabel(game.gameId)}
              aktiv
            />
          ) : (
            <>
              {tv.image && game.status !== "ergebnis" ? (
                <figure className="fp-game__photo">
                  <img src={tv.image.src} alt={tv.image.alt} />
                  <figcaption>{tv.image.credit}</figcaption>
                </figure>
              ) : null}
              {/* Im Ergebnis tragen Rangliste und Auflösung den Sieger. Die
                  Aufgabenfläche würde sonst die Rangliste aus dem 720er-Bild
                  schieben; genau das passierte bei Karte 04. */}
              {game.status !== "ergebnis" ? (
                <ol
                  className={`fp-game__grid fp-game__grid--${tv.columns}${tv.cells.length > 12 ? " fp-game__grid--dense" : ""}`}
                  // Karten mit mehr als vier Feldern (Band, Takte, Griffe) brauchen
                  // ihre Spaltenzahl auch dann, wenn es keine eigene CSS-Klasse gibt.
                  style={{ gridTemplateColumns: `repeat(${Math.min(12, Math.max(1, tv.columns))}, minmax(0, 1fr))` }}
                  aria-label={s("{x} Bühne", { x: s(game.title) })}
                >
                  {tv.cells.map((cell, index) => (
                    <li
                      key={`${cell.label}-${index}`}
                      className={`fp-game__cell is-${cell.tone ?? "idle"}${cell.image ? " has-photo" : ""}`}
                    >
                      {cell.image ? (
                        <img className="fp-game__cell-photo" src={cell.image.src} alt={cell.image.alt} loading="lazy" />
                      ) : null}
                      <span>{cell.label}</span>
                    </li>
                  ))}
                </ol>
              ) : null}
              {game.status !== "ergebnis" ? (
                <ul className="fp-game__players" aria-label={s("Spielerstatus")}>
                  {tv.players.map((row) => (
                    <li key={row.playerId} className={`is-${row.tone ?? "idle"}`}>
                      <strong>{row.name}</strong>
                      <span>{s(row.status)}</span>
                      {row.value ? <b>{row.value}</b> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
          {!tv.race && tv.solution ? <p className="fp-game__solution">{s("Auflösung: {x}", { x: s(tv.solution) })}</p> : null}
        </>
        )
      ) : game.status === "uebung" && game.practice?.result ? null : (
        <p className="fp-game__instruction">{s("Das Minispiel wird geladen …")}</p>
      )}

      {game.status === "uebung" && game.practice?.result ? (
        <div className="fp-practice-result">
          <p className="fp-game__instruction">{s("Übung vorbei. Nur euer Kernwert, keine Rangliste.")}</p>
          <ul className="fp-game__players" aria-label={s("Übungsergebnis")}>
            {game.practice.result.rows.map((row) => (
              <li key={row.playerId}>
                <strong>{row.name}</strong>
                <span>{row.value}</span>
              </li>
            ))}
          </ul>
          {game.practice.result.hitRate ? (
            <p className="fp-game__hint">{s("Trefferquote: {x}", { x: game.practice.result.hitRate })}</p>
          ) : null}
          <p className="fp-game__detail">{game.practice.result.goal}</p>
          <p className="fp-game__hint">{s("Weiter bestätigt die Gastgeber-Person am Handy.")}</p>
        </div>
      ) : null}

      {game.status === "ergebnis" && game.result && !game.tv?.race && !game.tv?.sluice ? (
        <p className="fp-game__winner">
          {game.result.winnerName ? s("{name} gewinnt", { name: game.result.winnerName }) : s("Kein Sieger")}
        </p>
      ) : null}
      {game.status === "ergebnis" && game.result && !game.tv?.race && !game.tv?.sluice ? (
        <ol className="fp-game__result" aria-label={s("Ergebnis")}>
          {game.result.ranking.map((row) => (
            <li key={row.playerId}>
              <span>{row.name}</span>
              <strong>{s("+{n} Ruhm", { n: row.award })}</strong>
            </li>
          ))}
        </ol>
      ) : null}
      {game.status === "ergebnis" && game.result?.tiedTop ? (
        <p className="fp-game__hint">{s("Gleichstand: Die betroffenen Plätze teilen die Rangsumme.")}</p>
      ) : null}
      {game.status === "ergebnis" && game.result?.recordLine ? (
        <p className="fp-game__record">
          <RecordTone active={game.result.newRecordIds.length > 0} />
          {game.result.newRecordIds.length > 0 ? <strong>{s("Neuer Rekord!")} </strong> : null}
          {s(game.result.recordLine)}
        </p>
      ) : null}
    </section>
  );
}

function ShopOffer({ fp }: { fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  const activeId = fp.turnId;
  const coins = activeId ? (fp.coins[activeId] ?? 0) : 0;
  const keys = activeId ? (fp.keys[activeId] ?? null) : null;
  return (
    <section className="fp-shop" aria-label={s("Shop-Angebot")}>
      <p className="fp-shop__kicker">{s("Shop-Angebot · Ruhm")}</p>
      <FamiliePartyShop items={fp.shop} coins={coins} keys={keys} label={s("Shop-Angebot am TV")} />
    </section>
  );
}

const RollingNumber = memo(function RollingNumber({ value }: { value: number }) {
  const [stand, setStand] = useState({ shown: value, dir: zahlRichtung(value, value), token: 0 });
  useEffect(() => {
    setStand((alt) => {
      if (alt.shown === value) return alt;
      return { shown: value, dir: zahlRichtung(alt.shown, value), token: alt.token + 1 };
    });
  }, [value]);
  return (
    <span
      key={stand.token}
      className={`fp-hud__number is-${stand.dir}`}
      aria-label={`${value}`}
    >
      {value}
    </span>
  );
});

function PlayerBar({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  // Die HUD-Zahl folgt dem Zählwerk der Zug-Sequenz, nicht schon dem Endstand.
  const lauf = useZugLauf(fp, room.code);
  const anteil = lauf.seq ? zahlungsAnteil(lauf.seq, lauf.ms) : 1;
  const coinDelta = fp.lastField?.coinDelta ?? 0;
  const keyDelta = fp.lastField?.keyDelta ?? 0;
  const sichtbar = (wert: number, delta: number, playerId: string) =>
    lauf.seq?.playerId === playerId && lauf.laeuft
      ? zaehlwert(wert - delta, delta, anteil)
      : wert;
  // Im Ergebnis gilt die Endrangliste; sonst die laufende Rangliste.
  const endRows = room.phase === "ergebnis" ? fp.result?.rows : null;
  const rows = endRows?.map((row) => ({
    playerId: row.playerId,
    name: row.name,
    coins: row.coins,
    keys: row.keys,
    stars: fp.sterne[row.playerId] ?? 0,
  })) ?? room.ranking.map((row) => ({
    playerId: row.playerId,
    name: row.name,
    coins: sichtbar(fp.coins[row.playerId] ?? 0, coinDelta, row.playerId),
    keys: sichtbar(totalKeys(fp.keys[row.playerId]), keyDelta, row.playerId),
    stars: fp.sterne[row.playerId] ?? 0,
  }));
  return (
    <section className="fp-hud" aria-label={s("Spielerleiste")}>
      <ol
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))`,
        }}
      >
        {rows.map((row) => {
          const turn = row.playerId === fp.turnId;
          return (
            <li
              key={row.playerId}
              className={turn ? "is-turn" : undefined}
              aria-current={turn ? "true" : undefined}
            >
              <span className="fp-hud__pointer" aria-hidden>
                {turn ? <Icon name="chevron-right" size={18} /> : null}
              </span>
              <span className="fp-hud__name">{row.name}</span>
              <span className="fp-hud__stats">
                <span className="fp-hud__stat">
                  <RollingNumber value={row.coins} />
                  <small>{s("Ruhm")}</small>
                </span>
                <span className="fp-hud__stat">
                  <RollingNumber value={row.keys} />
                  <small>{s(row.keys === 1 ? "Key" : "Keys")}</small>
                </span>
                <span className="fp-hud__stat">
                  <RollingNumber value={row.stars} />
                  <small>{s(row.stars === 1 ? "Stern" : "Sterne")}</small>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const PHASE_LABEL: Record<string, string> = {
  lobby: "Lobby",
  wurf: "Wurf",
  feld: "Feldaktion",
  gabelung: "Gabelung",
  finale: "Finale",
  ergebnis: "Ergebnis",
};

function DebugPanel({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  return (
    <aside className="fp-debug" aria-label={s("Debug-Anzeige")}>
      <p className="fp-debug__title">Debug</p>
      <dl>
        <div>
          <dt>{s("Phase")}</dt>
          <dd>{s(PHASE_LABEL[room.phase] ?? "Unbekannt")}</dd>
        </div>
        <div>
          <dt>{s("Runde")}</dt>
          <dd>{s("{a} von {b}", { a: Math.min(fp.round, fp.totalRounds), b: fp.totalRounds })}</dd>
        </div>
        <div>
          <dt>{s("Am Zug")}</dt>
          <dd>{fp.turnName ?? s("Niemand")}</dd>
        </div>
        <div>
          <dt>{s("Personen")}</dt>
          <dd>{room.players.length}</dd>
        </div>
        <div>
          <dt>{s("Letztes Ereignis")}</dt>
          <dd>{s(fp.lastEvent)}</dd>
        </div>
      </dl>
      <a href="?debug=0">{s("Debug aus")}</a>
    </aside>
  );
}

function InventoryBoard({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  return (
    <section className="fp-bags" aria-label={s("Gepäck")}>
      <p className="fp-bags__kicker">{s("Gepäck · höchstens 3")}</p>
      <ul>
        {room.players.map((player) => {
          const items = fp.inventory[player.id] ?? [];
          return (
            <li key={player.id}>
              <span className="fp-bags__person">{player.name}</span>
              <span className="fp-bags__coins">{s("{n} Ruhm", { n: fp.coins[player.id] ?? 0 })}</span>
              <span className="fp-bags__items">
                {items.length === 0
                  ? s("leer")
                  : items.map((id) => s(fp.shop.find((item) => item.id === id)?.name ?? id)).join(" · ")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Rail({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const s = sFuer(useSprache());
  const maxKeys = Math.max(0, ...room.ranking.map((row) => row.value));
  return (
    <aside className="fp-rail" aria-label={s("Live-Rangliste")}>
      <div className="fp-rail__turn">
        <p className="fp-rail__kicker">
          {s(room.phase === "finale" ? "Finale" : room.phase === "feld" ? "Feldaktion" : "Am Zug")}
        </p>
        <h2>{room.phase === "finale" ? s("Schleuse Horkheim") : (fp.turnName ?? s("Niemand"))}</h2>
        <p>
          {s("Runde {a} von {b}", { a: Math.min(fp.round, fp.totalRounds), b: fp.totalRounds })}
          {fp.lastRoundDouble && fp.round >= fp.totalRounds ? s(" · zählt doppelt") : ""}
        </p>
      </div>

      <p className="fp-rail__event" aria-live="polite">
        {s(fp.lastEvent)}
      </p>
      {fp.lastField ? (
        <div className="fp-rail__field">
          <span>{s(fp.lastField.name)}</span>
          <strong>{fp.lastField.reward ? s(fp.lastField.reward) : s("Feld ausgelöst")}</strong>
          {fp.lastField.shortcut ? <small>{s(fp.lastField.shortcut)}</small> : null}
        </div>
      ) : null}
      {fp.lastCard ? (
        <div className="fp-rail__card">
          <span>{s("Ereigniskarte")}</span>
          <strong>{s(fp.lastCard.title)}</strong>
          <small>{s(fp.lastCard.text)}</small>
        </div>
      ) : null}
      <p className="fp-rail__hint">
        {maxKeys > 0
          ? s("Laterne = Führung. Verfolger: bei 1 oder 2 ein Feld Aufwind.")
          : s("Noch kein Schlüssel: Die Laterne teilt sich bei Gleichstand.")}
      </p>
    </aside>
  );
}

/** Die Bühne: Stadtkarte, Figuren, Laterne, Rundenzähler und Finale. */
export default function FamiliePartyTv({
  code,
  initial,
  debug = false,
  testModus = false,
}: {
  code: string;
  initial: PublicRoom;
  debug?: boolean;
  /** W13 P3: nur der Prüfserver setzt das (HAUSBOARD_TEST_DIALOGE=1). */
  testModus?: boolean;
}) {
  const s = sFuer(useSprache());
  const room = useRoom(code, "tv", initial);
  const fp = room.familieparty;
  const fpImpuls = useSpielImpuls("familieparty", fp ? [`Runde ${fp.round}`] : []);
  const stageRef = useRef<HTMLElement | null>(null);
  useTvFocus(stageRef);
  const { prefs, bereit, setTon, setBewegung } = useFeedback("tv");
  useEffect(() => {
    armHausAudio();
  }, []);
  const fanfare = room.phase === "ergebnis" || fp?.finale?.status === "ergebnis";
  const minigameFanfare =
    fp?.minigame?.status === "ergebnis"
      ? `${fp.minigame.gameId}:${fp.minigame.id}`
      : null;
  useEffect(() => {
    if (!prefs.ton || !fanfare) return;
    // Runde beendet: der eigene, warme Schlusstons aus dem HausBoard-Satz.
    spieleHausTon("rundeEnde");
  }, [prefs.ton, fanfare]);

  // W4.11: Siegerehrung – ruhige Fanfare einmal, Feier per Tipp oder Taste überspringbar.
  const [siegFeier, setSiegFeier] = useState(true);
  const skipSieg = useCallback(() => setSiegFeier(false), []);
  useEffect(() => {
    if (room.phase === "ergebnis") {
      setSiegFeier(true);
    } else {
      setSiegFeier(false);
    }
  }, [room.phase]);
  useEffect(() => {
    if (room.phase !== "ergebnis" || !siegFeier || !prefs.ton) return;
    spieleSiegFanfare();
  }, [room.phase, siegFeier, prefs.ton]);
  useEffect(() => {
    if (room.phase !== "ergebnis") return;
    const onSiegKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const taste = event.key;
      const skipTaste =
        taste === "Enter" || taste === " " || taste === "Spacebar" || taste === "OK" ||
        taste === "Select" || taste === "Escape" || taste === "Backspace" ||
        taste === "GoBack" || taste === "BrowserBack" || taste === "XF86Back";
      if (!skipTaste) return;
      // Enter auf einem Link lässt den Link selbst klicken (Rückweg bleibt erreichbar).
      if (taste === "Enter" && target?.closest("a")) return;
      event.preventDefault();
      event.stopPropagation();
      setSiegFeier(false);
    };
    window.addEventListener("keydown", onSiegKey, true);
    return () => window.removeEventListener("keydown", onSiegKey, true);
  }, [room.phase]);
  useEffect(() => {
    if (!prefs.ton || !minigameFanfare) return;
    // Minispiel-Sieg: eigener Sieg-Ton, nicht die Rundenfanfare.
    spieleHausTon("sieg");
  }, [prefs.ton, minigameFanfare]);
  const vorigeRunde = useRef<number | null>(null);
  useEffect(() => {
    const runde = fp?.round ?? null;
    if (runde !== null && vorigeRunde.current !== null && runde > vorigeRunde.current && prefs.ton) {
      spieleHausTon("rundeStart");
    }
    vorigeRunde.current = runde;
  }, [fp?.round, prefs.ton]);
  // Runde 49: der Zug wechselt am TV hörbar – vom Lobby-Start bis zum nächsten Spieler.
  const letzterSpieler = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const zug = fp?.turnId ?? null;
    if (
      zug !== null &&
      (letzterSpieler.current === undefined || zug !== letzterSpieler.current) &&
      prefs.ton
    ) {
      spieleHausTon("spielerwechsel");
    }
    letzterSpieler.current = zug;
  }, [fp?.turnId, prefs.ton]);

  // Wendepunkt: Zoll offen, Duell, Finale oder Minispiel heben den Teppich.
  const wendepunkt = Boolean(
    fp &&
      (fp.zoll?.offen === null ||
        fp.duel ||
        fp.finale?.status === "lauf" ||
        fp.minigame),
  );
  useEffect(() => {
    if (!prefs.ton) return;
    teppichHoehe(wendepunkt);
  }, [prefs.ton, wendepunkt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(target.tagName)) return;
      const step = Math.max(240, window.innerHeight * 0.8);
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        window.scrollBy({ top: step, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        window.scrollBy({ top: -step, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "Home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "End") {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!fp) {
    return (
      <main className="game-tv fp-tv" ref={stageRef}>
        <Laden label={s("FamilieParty wird geladen …")} />
      </main>
    );
  }

  if (room.phase === "lobby" && !fp.minigame) {
    return (
      <main className="game-tv fp-tv fp-tv--lobby" ref={stageRef}>
        <header className="fp-tv__head">
          <p className="fp-tv__kicker">{s("FamilieParty · Lobby")}</p>
          <p className="game-tv__room">{s("Lobby")}</p>
        </header>
        <FeedbackSchalter
          ton={prefs.ton}
          bewegung={prefs.bewegung}
          bereit={bereit}
          setTon={setTon}
          setBewegung={setBewegung}
          className="fp-schalter--lobby"
          kompakt
        />
        <section className="fp-lobby">
          <div className="fp-lobby__intro">
            <p className="fp-lobby__kicker">Neckarsulm · Heilbronn · Schleuse Horkheim</p>
            <h1>{s("Mitspielen")}</h1>
            <p className="fp-lobby__meta">
              {s("{mode} · {min} Minuten · {runden} Runden · bis {max} Spieler", { mode: s(fp.modeLabel), min: fp.durationMin, runden: fp.totalRounds, max: fp.maxPlayers })}
            </p>
            <ul className="fp-lobby__players" aria-label={s("Spieler in der Lobby")}>
              {room.players.map((player) => (
                <li key={player.id}>
                  <span className="fp-lobby__dot" aria-hidden />
                  {player.name}
                  {player.id === room.hostId ? s(" · Gastgeber") : ""}
                </li>
              ))}
            </ul>
            <form action={familiepartyTvSeatAction} className="fp-lobby__tvseat">
              <input type="hidden" name="code" value={room.code} />
              <label>
                <span>{s("Am TV steuern")}</span>
                <select name="playerId" defaultValue={fp.tvPlayerId ?? room.hostId}>
                  {room.players.map((player) => (
                    <option key={player.id} value={player.id}>
                      {player.name}
                    </option>
                  ))}
                </select>
              </label>
              <SekundaerKnopf type="submit">
                {s("Tastatur übernehmen")}
              </SekundaerKnopf>
            </form>
          </div>
          <CityBoard room={room} fp={fp} />
        </section>
      </main>
    );
  }

  // Aussetzen zeigen: gerade ausgelöst oder als offene Karte im Umlauf.
  const offenerAussetzer = Object.entries(fp.skipAll ?? {}).find(([, rest]) => rest > 0);
  const skipHinweis =
    fp.lastSkip && room.now - fp.lastSkip.at < 8_000
      ? { name: fp.lastSkip.name, reason: fp.lastSkip.reason }
      : offenerAussetzer
        ? {
            name:
              room.players.find((player) => player.id === offenerAussetzer[0])?.name ?? s("Jemand"),
            reason: fp.lastCard?.title ?? "Ereigniskarte",
          }
        : null;

  // Was jetzt passiert und was als Nächstes kommt: zwei Zeilen, die in jeder
  // Phase stehen. Sie ersetzen Kicker und Titel, damit das Bild nicht wächst.
  const turnIndex = Math.max(0, room.players.findIndex((player) => player.id === fp.turnId));
  const naechstePerson =
    room.players[(turnIndex + 1) % Math.max(1, room.players.length)]?.name ?? s("Jemand");
  const [tafelPhase, setTafelPhase] = useState<"tafel" | "wechsel" | null>(null);
  const [ansageNach, setAnsageNach] = useState(false);
  const tafelPhaseCb = useCallback((phase: "tafel" | "wechsel" | null) => {
    setTafelPhase((alt) => {
      if (alt && !phase) setAnsageNach(true);
      return phase;
    });
  }, []);
  const ansageEnde = useCallback(() => setAnsageNach(false), []);
  const mg = fp.minigame;
  const jetzt = (() => {
    if (mg) {
      if (mg.status === "auswahl") return s("{name} wählt ein Minispiel", { name: mg.chooserName ?? s("Jemand") });
      if (mg.status === "wetten") return s("Wetten am Handy");
      if (mg.status === "ergebnis") return s("Ergebnis am TV");
      if (mg.status === "lauf") return s("{x} läuft", { x: s(mg.title) });
      return s("Gleich: {x}", { x: s(mg.title) });
    }
    if (room.phase === "wurf") return s("{name} würfelt am Handy", { name: fp.turnName ?? s("Jemand") });
    if (room.phase === "gabelung") return s("{name} wählt den Weg", { name: fp.turnName ?? s("Jemand") });
    if (room.phase === "feld") return s("Feld wird ausgelöst");
    if (room.phase === "finale") return s("Schleuse Horkheim");
    return s("Die Stadtkarte");
  })();
  const danach = (() => {
    if (mg) {
      if (mg.status === "ergebnis")
        return s("Danach: Runde {r} · {name}", { r: Math.min(fp.round + 1, fp.totalRounds), name: naechstePerson });
      return s("Danach: Ergebnis am TV");
    }
    if (room.phase === "wurf") return s("Danach: Figur zieht");
    if (room.phase === "gabelung") return s("Danach: Feld wird ausgelöst");
    if (room.phase === "feld")
      return s("Danach: Runde {r} · {name}", { r: Math.min(fp.round + 1, fp.totalRounds), name: naechstePerson });
    if (room.phase === "finale") return s("Danach: Siegerehrung");
    return s("Danach: Runde {r} · {name}", { r: fp.round + 1, name: naechstePerson });
  })();

  return (
    <main
      ref={stageRef}
      className={`game-tv fp-tv${room.phase === "finale" ? " fp-tv--finale" : ""}${prefs.bewegung ? "" : " fp-tv--still"}`}
      data-bewegung={prefs.bewegung ? "an" : "aus"}
      data-letzte-runde={fp.round >= fp.totalRounds ? "1" : "0"}
      data-ton={prefs.ton ? "an" : "aus"}
      tabIndex={0}
      aria-label={s("FamilieParty TV-Bühne, mit Pfeiltasten bedienen")}
    >
      <HandkartenReveal reveal={fp.handReveal} />
      {room.phase !== "ergebnis" ? <Zwischenstand room={room} fp={fp} /> : null}
      <MinispielErgebnis fp={fp} naechsteName={naechstePerson} onPhase={tafelPhaseCb} />
      {room.phase !== "ergebnis" ? (
        <Rundenstart
          room={room}
          fp={fp}
          gesperrt={tafelPhase !== null}
          erzwinge={ansageNach}
          onEnde={ansageEnde}
        />
      ) : null}

      <header className="fp-tv__head">
        <div>
          <p className="fp-tv__kicker"><Icon name="trophy" size={26} variant="filled" /> {room.phase === "ergebnis" ? s(fp.modeLabel) : danach}</p>
          {room.phase !== "ergebnis" ? (
            <h1 className="fp-tv__title" aria-live="polite">
              {jetzt}
            </h1>
          ) : null}
        </div>
        {room.phase !== "ergebnis" ? (
          <div className="fp-tv__status">
            <p>
              {s("Runde {a} von {b}", { a: Math.min(fp.round, fp.totalRounds), b: fp.totalRounds })}
            </p>
            {fp.round >= fp.totalRounds ? (
              <span className="fp-badge fp-badge--letzte">{s("Letzte Runde")}</span>
            ) : null}
            {fp.lastRoundDouble && fp.round >= fp.totalRounds ? (
              <span className="fp-badge">{s("Letzte Runde zählt doppelt")}</span>
            ) : null}
          </div>
        ) : null}
      </header>

      {room.phase !== "ergebnis" ? <PlayerBar room={room} fp={fp} /> : null}
      {debug ? <DebugPanel room={room} fp={fp} /> : null}

      {room.phase !== "finale" && room.phase !== "ergebnis" ? (
        <ZugSequenz
          fp={fp}
          code={room.code}
          name={
            room.players.find((player) => player.id === fp.lastMove?.playerId)?.name ?? s("Jemand")
          }
          ton={prefs.ton}
          bewegung={prefs.bewegung}
        />
      ) : null}

      {room.phase === "finale" && (
        <FeedbackSchalter
          ton={prefs.ton}
          bewegung={prefs.bewegung}
          bereit={bereit}
          setTon={setTon}
          setBewegung={setBewegung}
          className="fp-schalter--tv"
          kompakt
        />
      )}

      {room.phase === "finale" && fp.finale ? <FinaleStage fp={fp} now={room.now} /> : null}
      {room.phase === "ergebnis" ? (
        <ResultStage fp={fp} room={room} feier={siegFeier} onSkip={skipSieg} />
      ) : null}
      {room.phase === "ergebnis" && siegFeier ? <EndBonusStage fp={fp} now={room.now} /> : null}

      {room.phase !== "finale" && room.phase !== "ergebnis"
        ? fp.minigame
          ? fp.minigame?.status === "auswahl"
            ? <ChoiceStage fp={fp} now={room.now} code={code} />
            : <MinigameStage fp={fp} now={room.now} code={code} />
          : <DuelStage fp={fp} now={room.now} />
        : null}

      {!fp.minigame && room.phase !== "finale" && room.phase !== "ergebnis" ? (
        <>
          {room.phase === "gabelung" ? (
            <TvJunction fp={fp} code={code} hostId={room.hostId} />
          ) : null}
          {fp.zoll && fp.zoll.offen === null ? (
            <Karte as="section" className="fp-zoll" aria-label={s("Zoll am Neckarsteg")}>
              <p className="fp-zoll__kicker">{s("Wendepunkt · Neckarsteg-Zoll")}</p>
              <p className="fp-zoll__text">
                {s("{name} entscheidet: Brücke für alle offen oder Zoll kassieren.", { name: fp.zoll.name })}
              </p>
              <div className="fp-zoll__choices">
                <form action={familiepartyTvZollAction}>
                  <input type="hidden" name="code" value={room.code} />
                  <input type="hidden" name="offen" value="1" />
                  <PrimaerKnopf type="submit" className="fp-zoll__btn">
                    {s("Brücke öffnen · alle +1 Ruhm")}
                  </PrimaerKnopf>
                </form>
                <form action={familiepartyTvZollAction}>
                  <input type="hidden" name="code" value={room.code} />
                  <input type="hidden" name="offen" value="0" />
                  <SekundaerKnopf type="submit" className="fp-zoll__btn">
                    {s("Zoll kassieren · {name} +4, andere −1", { name: fp.zoll.name })}
                  </SekundaerKnopf>
                </form>
              </div>
            </Karte>
          ) : null}

          {skipHinweis ? (
            <p className="fp-skip" role="status">
              <strong>{s("{name} setzt aus", { name: skipHinweis.name })}</strong>
              <span>{s("Grund: {x}", { x: s(skipHinweis.reason) })}</span>
            </p>
          ) : null}
          <div className="fp-stage fp-stage--live">
            <BrettLive
              fp={fp}
              players={room.players}
              code={room.code}
              bewegung={prefs.bewegung}
              testModus={testModus}
            />
            {fp.lastField &&
            room.phase === "feld" &&
            !fp.junction &&
            !fp.minigame &&
            !fp.duel &&
            !(fp.zoll && fp.zoll.offen === null) ? (
              <p className="fp-feld-banner" aria-live="polite">
                <span>{s(fp.lastField.name)}</span>
                <strong>{s(fp.lastField.reward ?? "")}</strong>
              </p>
            ) : null}
            <div className="fp-tv__side">
              <FeedbackSchalter
                ton={prefs.ton}
                bewegung={prefs.bewegung}
                bereit={bereit}
                setTon={setTon}
                setBewegung={setBewegung}
                className="fp-schalter--tv"
                kompakt
              />
              <Rail room={room} fp={fp} />
              <ul className="fp-legend" aria-label={s("Feldarten am Brett")}>
                {(Object.keys(CITY_EFFECT_MARKS) as Array<keyof typeof CITY_EFFECT_MARKS>).map(
                  (kind) => (
                    <li key={kind}>
                      <span aria-hidden style={{ color: CITY_EFFECT_MARKS[kind].color }}>
                        {CITY_EFFECT_MARKS[kind].symbol}
                      </span>
                      {s(CITY_EFFECT_MARKS[kind].word)}
                    </li>
                  ),
                )}
              </ul>
              <section className="fp-economy" aria-label={s("Wirtschaft")}>
                <ShopOffer fp={fp} />
                <InventoryBoard room={room} fp={fp} />
              </section>
            </div>
          </div>
        </>
      ) : null}

      <footer className="fp-tv__foot">
        <span>{s(fp.modeLabel)}</span>
        <span>
          {room.phase === "ergebnis"
            ? s("Nochmal am Handy der Gastgeber-Person")
            : room.phase === "finale"
              ? s("{name} am Schleusentor", { name: fp.finale?.currentName ?? s("Jemand") })
              : fp.minigame
                ? s("{title} · {status}", { title: s(fp.minigame.title), status: s(fp.minigame.status === "wetten" ? "Wetten am Handy" : fp.minigame.status === "lauf" ? "Jetzt spielen" : "Auswertung") })
                : room.phase === "gabelung"
                  ? s("{name} wählt den Weg", { name: fp.turnName ?? s("Jemand") })
                  : room.phase === "feld"
                    ? s("{name} löst das Feld aus", { name: fp.turnName ?? s("Jemand") })
                    : s("{name} würfelt", { name: fp.turnName ?? s("Jemand") })}
        </span>
        <Link href="/bereich/spiele">{s("Zurück zur Konsole")}</Link>
      </footer>
      <SpielBuehne
        spiel="familieparty"
        zustand={room.phase === "ergebnis" ? "SIEG_FREUDE" : room.phase === "finale" || fp?.minigame?.status === "lauf" ? "AKTION" : room.phase === "lobby" ? "IDLE" : "AKTIV_BEREIT"}
        impuls={fpImpuls}
        sieg={room.phase === "ergebnis"}
      />
    </main>
  );
}
