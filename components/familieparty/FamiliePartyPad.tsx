"use client";

import { useRouter } from "next/navigation";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  familiepartyBetAction,
  familiepartyBuyAction,
  familiepartyChoiceAction,
  familiepartyDuelAction,
  familiepartyDuelInputAction,
  familiepartyDuelPingAction,
  familiepartyDuelReadyAction,
  familiepartyFieldAction,
  familiepartyFinaleRetryAction,
  familiepartyFinaleTapAction,
  familiepartyZollAction,
  familiepartyFreeRollAction,
  familiepartyJunctionAction,
  familiepartyMinigameAction,
  familiepartyMinigameInputAction,
  familiepartyPracticeAction,
  familiepartyRollAction,
  familiepartyUseItemAction,
  familiepartySkipAction,
} from "@/lib/gameActions";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";
import type { FamiliePartyItemId, FamiliePartyKeys } from "@/lib/games/types";
import type { FamilyMinigameInput, FamilyMinigamePhoneTask } from "@/lib/familieparty/minigames/types";
import FamiliePartyPracticeOffer from "./FamiliePartyPracticeOffer";
import FamiliePartyCard from "@/components/familieparty/FamiliePartyCard";
import { FamiliePartyShop } from "@/components/familieparty/FamiliePartyShop";
import HandkartenLeiste from "@/components/familieparty/HandkartenLeiste";
import RacePad from "./RacePad";
import SchleusePad from "./schleuse/SchleusePad";
import { MinispielRahmen } from "./minigame/MinispielRahmen";
import { MixPad, SteerPad } from "./HeilbronnPads";
import RecordTone from "./RecordTone";
import FeedbackSchalter from "./FeedbackSchalter";
import { useFeedback, useVibration } from "./useFeedback";
import { boardJunctionName, boardOutgoingEdges } from "@/lib/familieparty/board-graph";
import { Icon, Karte, Laden, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

interface Props {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
  /** Nur für die Dev-Route: Zoll ohne Anmeldung entscheiden. */
  zollAction?: (formData: FormData) => Promise<void>;
  /** Nur für die Dev-Route: Handkarte ohne Anmeldung spielen. */
  handAction?: (input: {
    code: string;
    cardId: string;
    targetId: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  /** Nur für die Dev-Route ohne Anmeldung: kein Ping (der würde weiterleiten). */
  duellPing?: boolean;
}

function keyText(keys: FamiliePartyKeys | undefined): string {
  const value = keys ?? { haus: 0, golden: 0, rostig: 0 };
  return `${value.haus} Haus · ${value.golden} golden · ${value.rostig} rostig`;
}

function total(keys: FamiliePartyKeys | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

function itemName(id: FamiliePartyItemId): string {
  return (
    {
      fahrkarte: "Fahrkarte",
      taschenlampe: "Taschenlampe",
      glueckswuerfel: "Glückswürfel",
      funkgeraet: "Funkgerät",
      bootsschluessel: "Bootsschlüssel",
      brezel: "Brezel",
      stadtplan: "Stadtplan",
      bukowski: "Bukowski-Armband",
      schleusenmarke: "Schleusen-Marke",
    } satisfies Record<FamiliePartyItemId, string>
  )[id];
}

function secondsLeft(until: number | null, now: number): number {
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

function DuelSymbol({ symbol }: { symbol: string }) {
  if (symbol === "stern") {
    return <Icon name="star" size={26} variant="filled" />;
  }
  return (
    <span
      className={`fp-duel-shape fp-duel-shape--${symbol === "dreieck" ? "dreieck" : "kreis"}`}
      aria-hidden
    />
  );
}

function DuelPanel({
  fp,
  code,
  now,
  ping = true,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  now: number;
  ping?: boolean;
}) {
  const router = useRouter();
  const duel = fp.duel;
  const result = fp.lastDuel;
  const shown = duel ?? result;
  const clock = useClock(Boolean(duel));
  // Handyzeit und Serverzeit können auseinanderliegen; die Differenz seit dem
  // ersten Rendern ist auf beiden Uhren gleich.
  const [basis, setBasis] = useState<{ server: number; client: number } | null>(null);
  useEffect(() => {
    setBasis((cur) => cur ?? { server: now, client: Date.now() });
  }, [now]);
  const jetzt = duel && basis ? basis.server + (clock - basis.client) : now;
  const duelId = duel?.id ?? null;
  const participant = Boolean(shown?.isDuelist);
  const myRole = shown?.myRole ?? null;

  useEffect(() => {
    if (!ping || !duelId || !participant) return;
    const senden = () => {
      void familiepartyDuelPingAction({ code }).then(() => router.refresh());
    };
    senden();
    const timer = window.setInterval(senden, 5_000);
    // Countdown, Ergebnis und nächste Runde kommen vom Server; das Handy holt
    // sie im Sekundentakt, ohne auf den nächsten Ping zu warten.
    const ticker = window.setInterval(() => router.refresh(), 1_000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(ticker);
    };
  }, [code, duelId, participant, ping, router]);

  if (!shown) return null;
  const winsChallenger = shown.wins[shown.challengerId] ?? 0;
  const winsTarget = shown.wins[shown.targetId] ?? 0;
  const myWins = myRole === "target" ? winsTarget : winsChallenger;
  const otherWins = myRole === "target" ? winsChallenger : winsTarget;
  const otherName = myRole === "target" ? shown.challengerName : shown.targetName;
  const done = !duel;

  return (
    <Karte as="section" className={`fp-pad__duel${done ? " is-done" : ""}`} aria-live="assertive" aria-label="Duell">
      <p className="fp-pad__kicker">
        Duell · Best of 3 · Einsatz {shown.stake} Taler
      </p>
      <h3 className="fp-pad__duel-title">
        <span>{shown.challengerName}</span>
        <strong aria-label={`Stand ${winsChallenger} zu ${winsTarget}`}>
          {winsChallenger}:{winsTarget}
        </strong>
        <span>{shown.targetName}</span>
      </h3>

      {done ? (
        <>
          <p className="fp-pad__status" role="status">
            {shown.winnerName
              ? `${shown.winnerName} gewinnt das Duell.`
              : "Das Duell ist vorbei."}
          </p>
          <p className="gamepad__hint">{shown.message || "Kein Einsatz fällig."}</p>
        </>
      ) : duel.phase === "bereit" ? (
        <>
          <p className="fp-pad__duel-time">
            Noch {secondsLeft(duel.readyEndsAt, jetzt)} s · ohne Bereit startet das Duell trotzdem.
          </p>
          {participant ? (
            duel.ready[myRole === "target" ? duel.targetId : duel.challengerId] ? (
              <p className="fp-pad__status">Du bist bereit. Warte auf {otherName} …</p>
            ) : (
              <form action={familiepartyDuelReadyAction}>
                <input type="hidden" name="code" value={code} />
                <PrimaerKnopf type="submit" className="fp-pad__duel-main">
                  Bereit
                </PrimaerKnopf>
              </form>
            )
          ) : (
            <p className="fp-pad__status">Du siehst zu. Nur die beiden Duellpersonen drücken.</p>
          )}
        </>
      ) : duel.phase === "countdown" ? (
        <p className="fp-pad__duel-count" aria-label="Countdown">
          {Math.max(1, Math.ceil((duel.countdownEndsAt - jetzt) / 1000))}
        </p>
      ) : duel.phase === "ergebnis" ? (
        <>
          <p className="fp-pad__status" role="status">
            {duel.roundDraw
              ? `Runde ${duel.round}: Gleichstand.`
              : `${duel.roundWinnerId === duel.challengerId ? duel.challengerName : duel.targetName} gewinnt Runde ${duel.round}.`}
          </p>
          <p className="fp-pad__duel-score">
            Du {myScoreOf(duel, myRole)} · {otherName} {myScoreOf(duel, myRole, true)}
          </p>
          <p className="gamepad__hint">Gleich geht es weiter …</p>
        </>
      ) : participant ? (
        <>
          <p className="fp-pad__duel-game">
            Runde {duel.round} · {duel.currentGameName}
          </p>
          <p className="gamepad__hint">{duel.instruction}</p>
          <p className="fp-pad__duel-score">
            Du {myWins}:{otherWins} {otherName}
          </p>
          <DuelInput duel={duel} code={code} myRole={myRole} now={jetzt} />
        </>
      ) : (
        <>
          <p className="fp-pad__duel-game">
            Runde {duel.round} · {duel.currentGameName}
          </p>
          <p className="fp-pad__status">Du siehst zu. Der Stand läuft am TV.</p>
          <p className="fp-pad__duel-score">
            {duel.challengerName} {winsChallenger}:{winsTarget} {duel.targetName}
          </p>
        </>
      )}
    </Karte>
  );
}

function myScoreOf(
  duel: NonNullable<PublicFamiliePartyState["duel"]>,
  _role: "challenger" | "target" | "spectator" | null,
  other = false,
): number {
  return other ? (duel.opponentScore ?? 0) : (duel.myScore ?? 0);
}

function DuelInput({
  duel,
  code,
  myRole,
  now,
}: {
  duel: NonNullable<PublicFamiliePartyState["duel"]>;
  code: string;
  myRole: "challenger" | "target" | "spectator" | null;
  now: number;
}) {
  const input = duel.myInput;
  const progress = duel.myProgress;
  const game = duel.currentGameId;
  if (!game) return null;

  if (game === "reaktion") {
    if (input) return <p className="fp-pad__status">Getippt. Warte auf die andere Person …</p>;
    const wartet = duel.signalAt !== null && now < duel.signalAt;
    return (
      <form action={familiepartyDuelInputAction}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="kind" value="tap" />
        <PrimaerKnopf
          type="submit"
          className={`fp-pad__duel-main${wartet ? " is-waiting" : " is-signal"}`}
          disabled={wartet}
        >
          {wartet ? "Warte auf das Signal …" : "JETZT"}
        </PrimaerKnopf>
      </form>
    );
  }
  if (game === "folge") {
    if (input?.completedAt) return <p className="fp-pad__status">Folge geschafft. Warte auf die andere Person …</p>;
    return (
      <>
        <div className="fp-pad__duel-sequence" aria-label="Deine Folge">
          {duel.sequence.map((symbol, index) => (
            <span key={index} className={index < progress ? "is-done" : ""}>
              <DuelSymbol symbol={symbol} />
            </span>
          ))}
        </div>
        <form action={familiepartyDuelInputAction} className="fp-pad__duel-choice">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="choice" />
          {(["kreis", "dreieck", "stern"] as const).map((symbol) => (
            <PrimaerKnopf key={symbol} type="submit" name="value" value={symbol} >
              <span aria-hidden>
                <DuelSymbol symbol={symbol} />
              </span>
              <span className="fp-pad__duel-symbol-name">
                {symbol === "kreis" ? "Kreis" : symbol === "dreieck" ? "Dreieck" : "Stern"}
              </span>
            </PrimaerKnopf>
          ))}
        </form>
      </>
    );
  }
  const haelt = Boolean(input?.startedAt) && input?.endedAt === undefined;
  return (
    <form action={familiepartyDuelInputAction}>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="kind" value={haelt ? "release" : "hold"} />
      <PrimaerKnopf type="submit" className="fp-pad__duel-main">
        {haelt ? "Loslassen" : "Halten"}
      </PrimaerKnopf>
      <p className="gamepad__hint">Ziel: genau 2,0 Sekunden.</p>
    </form>
  );
}

/**
 * Sperre während der sichtbaren Zug-Sequenz.
 * Solange sie läuft, zeigt das Handy genau einen Knopf und keinen Wert,
 * den der TV noch nicht gezeigt hat.
 */
function useZugSperre(fp: PublicFamiliePartyState | null | undefined, meId: string): boolean {
  const [sperre, setSperre] = useState(false);
  const move = fp?.lastMove ?? null;
  const roll = fp?.lastRoll ?? null;
  const key =
    move && roll && move.playerId === meId
      ? `${move.playerId}:${roll.die}:${move.from}:${move.path.join(".")}`
      : null;

  useEffect(() => {
    if (!key || !move || !roll) {
      setSperre(false);
      return;
    }
    // Die Sperre endet mit der Serverfrist, nicht mit einer Client-Uhr.
    const rest = fp?.turnEndsAt ? fp.turnEndsAt - Date.now() : 0;
    if (rest <= 0) {
      setSperre(false);
      return;
    }
    try {
      const storeKey = `fp-pad-zug:${key}`;
      if (window.sessionStorage.getItem(storeKey) === "1") return;
      window.sessionStorage.setItem(storeKey, "1");
    } catch {
      // Ohne Speicher läuft die Sperre trotzdem.
    }
    setSperre(true);
    const timer = window.setTimeout(() => setSperre(false), rest);
    return () => window.clearTimeout(timer);
  }, [key, move, roll, fp?.turnEndsAt]);

  return sperre;
}

function useClock(active: boolean): number {
  // Runde BB: erst nach dem Aufbau ticken, damit der erste Aufbau dem Server
  // gleicht (keine Zeit im ersten Bild, kein Hydrationsfehler).
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (!active) return;
    setClock(Date.now());
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active]);
  return clock;
}

function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function MinigamePad({ task, code }: { task: FamilyMinigamePhoneTask; code: string }) {
  const [, startTransition] = useTransition();
  const sendInput = (input: FamilyMinigameInput) => {
    const data = new FormData();
    data.set("code", code);
    data.set("kind", input.kind);
    if (input.value !== undefined) data.set("value", String(input.value));
    if (input.index !== undefined) data.set("index", String(input.index));
    startTransition(async () => {
      await familiepartyMinigameInputAction(data);
    });
  };
  const mounted = useMounted();
  const [number, setNumber] = useState("");
  const [slider, setSlider] = useState(5);
  const [estimate, setEstimate] = useState("");
  const [range, setRange] = useState(0);
  useEffect(() => {
    setNumber("");
    setSlider(5);
    setEstimate("");
    setRange(Math.round((((task.min ?? 0) + (task.max ?? 100)) / 2) / Math.max(1, task.step ?? 1)) * Math.max(1, task.step ?? 1));
  }, [task.gameId, task.min, task.max, task.step]);

  if (task.mode === "race") return <RacePad task={task} code={code} />;
  if (task.sluice) return <SchleusePad task={task} code={code} />;
  if (task.mode === "steer") return <SteerPad task={task} onSend={sendInput} />;
  if (task.mode === "mix") return <MixPad task={task} onSend={sendInput} />;

  if (task.mode === "tap") {
    return (
      <MinispielRahmen task={task}>
        {task.controls?.length ? (
          <div className="fp-pad__dosier">
            {task.controls.includes("hold") ? (
              // Runde BD: echtes Halten. Druck beginnt, Loslassen beendet die Eingabe.
              <PrimaerKnopf
                type="button"
                className="fp-pad__bigtap"
                disabled={task.disabled}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  sendInput({ kind: "hold" });
                }}
                onPointerUp={() => sendInput({ kind: "release" })}
                onPointerCancel={() => sendInput({ kind: "release" })}
                onPointerLeave={() => sendInput({ kind: "release" })}
              >
                HALTEN
              </PrimaerKnopf>
            ) : null}
            {task.controls.includes("release") ? (
              <form action={familiepartyMinigameInputAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="kind" value="release" />
                <PrimaerKnopf type="submit" disabled={task.disabled}>
                  LOSLASSEN
                </PrimaerKnopf>
              </form>
            ) : null}
            {task.controls.includes("open") ? (
              <form action={familiepartyMinigameInputAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="kind" value="open" />
                <PrimaerKnopf type="submit" className="fp-pad__bigtap" disabled={task.disabled}>
                  TOR ÖFFNEN
                </PrimaerKnopf>
              </form>
            ) : null}
          </div>
        ) : (
          <form action={familiepartyMinigameInputAction}>
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="kind" value="tap" />
            <PrimaerKnopf type="submit" className="fp-pad__bigtap" disabled={task.disabled}>
              {task.tapLabel ?? (task.phase === "task" ? "JETZT TIPPEN" : "Bereit")}
            </PrimaerKnopf>
          </form>
        )}
      </MinispielRahmen>
    );
  }

  if (task.mode === "number") {
    return (
      <MinispielRahmen task={task}>
        {task.detail ? <p className="gamepad__hint">{task.detail}</p> : null}
        <form action={familiepartyMinigameInputAction} className="fp-pad__numberform">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="number" />
          <input
            name="value"
            type="number"
            inputMode="numeric"
            min={task.min ?? 0}
            max={task.max ?? 999}
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            disabled={task.disabled}
            aria-label="Deine Zahl"
            required
          />
          <PrimaerKnopf type="submit" disabled={task.disabled}>
            Tippen
          </PrimaerKnopf>
        </form>
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  if (task.mode === "sequence") {
    const felder = task.options?.length
      ? task.options
      : Array.from({ length: 9 }, (_, index) => ({ id: String(index), label: String(index + 1) }));
    return (
      <MinispielRahmen task={task}>
        <p className="gamepad__hint">Fortschritt {task.progress ?? 0} von {task.sequenceLength ?? 0}</p>
        <div
          className="fp-pad__cellgrid"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(5, task.columns ?? 3))}, minmax(0, 1fr))` }}
          aria-label="Merkfolge"
        >
          {felder.map((feld) => (
            <form action={familiepartyMinigameInputAction} key={feld.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="cell" />
              <input type="hidden" name="value" value={feld.id} />
              <SekundaerKnopf type="submit" className="fp-pad__cell" disabled={task.disabled} aria-label={`Feld ${feld.label}`}>
                {feld.label}
              </SekundaerKnopf>
            </form>
          ))}
        </div>
      </MinispielRahmen>
    );
  }

  if (task.mode === "grid") {
    return (
      <MinispielRahmen task={task}>
        {task.detail ? <p className="gamepad__hint">{task.detail}</p> : null}
        <p className="fp-pad__gridtitle">{task.instruction}</p>
        <div
          className="fp-pad__grid"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(6, task.columns ?? 4))}, minmax(0, 1fr))` }}
          aria-label="Felderraster"
        >
          {(task.options ?? []).map((option) => (
            <form action={familiepartyMinigameInputAction} key={option.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="cell" />
              <input type="hidden" name="index" value={option.id} />
              <input type="hidden" name="value" value={option.id} />
              <SekundaerKnopf type="submit" className="fp-pad__gridcell" disabled={task.disabled} aria-label={`Feld ${option.label}`}>
                {option.label}
              </SekundaerKnopf>
            </form>
          ))}
        </div>
      </MinispielRahmen>
    );
  }

  if (task.mode === "range") {
    const guessLocked = task.disabled && Boolean(task.status && /steht|gewertet|Schätzung/i.test(task.status));
    const min = task.min ?? 0;
    const max = task.max ?? 100;
    const step = task.step ?? 1;
    const unit = task.unit ?? "m";
    return (
      <MinispielRahmen task={task}>
        {task.detail ? <p className="gamepad__hint">{task.detail}</p> : null}
        <div className="fp-pad__range">
          <output aria-live="polite">{range} {unit}</output>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={range}
            onChange={(event) => setRange(Number(event.target.value))}
            disabled={task.disabled}
            aria-label={`Wert in ${unit}`}
          />
          <span className="fp-pad__range-ends" aria-hidden>
            <span>{min} {unit}</span>
            <span>{max} {unit}</span>
          </span>
        </div>
        <form action={familiepartyMinigameInputAction}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="estimate" />
          <input type="hidden" name="value" value={range} />
          <PrimaerKnopf type="submit" className="fp-pad__bigtap" disabled={task.disabled}>
            {task.confirmLabel ?? "Bestätigen"}
          </PrimaerKnopf>
        </form>
        {task.disabled ? (
          <p className="gamepad__hint fp-pad__locked" role="status">
            {guessLocked
              ? `Deine Schätzung steht: ${range} ${unit}. Warte auf die Auswertung.`
              : "Noch gesperrt: die Schätzung startet erst, wenn der Countdown vorbei ist."}
          </p>
        ) : (
          <p className="gamepad__hint">Schieber stellen, dann „{task.confirmLabel ?? "Bestätigen"}“ drücken.</p>
        )}
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  if (task.mode === "slider") {
    return (
      <MinispielRahmen task={task}>
        <div className="fp-pad__slider">
          <SekundaerKnopf
            type="button"
            className="fp-pad__slider-btn"
            disabled={task.disabled || slider <= (task.min ?? 0)}
            onClick={() => setSlider((value) => Math.max(task.min ?? 0, value - 1))}
            aria-label="Kleiner"
          >
            <Icon name="chevron-left" size={22} />
          </SekundaerKnopf>
          <output aria-live="polite">{slider}</output>
          <SekundaerKnopf
            type="button"
            className="fp-pad__slider-btn"
            disabled={task.disabled || slider >= (task.max ?? 10)}
            onClick={() => setSlider((value) => Math.min(task.max ?? 10, value + 1))}
            aria-label="Größer"
          >
            <Icon name="chevron-right" size={22} />
          </SekundaerKnopf>
        </div>
        <form action={familiepartyMinigameInputAction}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="slider" />
          <input type="hidden" name="value" value={slider} />
          <PrimaerKnopf type="submit" disabled={task.disabled}>Hälfte setzen</PrimaerKnopf>
        </form>
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  if (task.mode === "estimate") {
    return (
      <MinispielRahmen task={task}>
        <form action={familiepartyMinigameInputAction} className="fp-pad__numberform">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="estimate" />
          <input
            name="value"
            type="number"
            inputMode="decimal"
            step={task.step ?? 1}
            value={estimate}
            onChange={(event) => setEstimate(event.target.value)}
            disabled={task.disabled}
            aria-label="Deine Schätzung"
            required
          />
          <PrimaerKnopf type="submit" disabled={task.disabled}>Schätzen</PrimaerKnopf>
        </form>
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  if (task.mode === "sort") {
    return (
      <MinispielRahmen task={task}>
        <ol className="fp-pad__sortlist">
          {(task.cards ?? []).map((card, index) => (
            <li key={card.id}>
              <span>{card.label}</span>
              <span className="fp-pad__sortbuttons">
                {(["up", "down"] as const).map((direction) => (
                  <form action={familiepartyMinigameInputAction} key={direction}>
                    <input type="hidden" name="code" value={code} />
                    <input type="hidden" name="kind" value="move" />
                    <input type="hidden" name="index" value={index} />
                    <input type="hidden" name="direction" value={direction} />
                    <SekundaerKnopf
                      type="submit"
                      className="fp-pad__sortbtn"
                      disabled={task.disabled}
                      aria-label={`${card.label} nach ${direction === "up" ? "oben" : "unten"}`}
                    >
                      <Icon
                        name="chevron-left"
                        size={22}
                        style={{ transform: direction === "up" ? "rotate(90deg)" : "rotate(-90deg)" }}
                      />
                    </SekundaerKnopf>
                  </form>
                ))}
              </span>
            </li>
          ))}
        </ol>
        <form action={familiepartyMinigameInputAction}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="submit" />
          <PrimaerKnopf type="submit" disabled={task.disabled}>Abgeben</PrimaerKnopf>
        </form>
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  if (task.mode === "choice") {
    const zones = task.layout === "zones";
    // „keys“ hält zehn Ziffern auch bei 320 px in zwei Reihen statt einer langen Spalte.
    const keys = task.layout === "keys";
    return (
      <MinispielRahmen task={task}>
        <div
          className={zones ? "fp-pad__zones" : keys ? "fp-pad__choices fp-pad__choices--small" : "fp-pad__choices"}
          // Bis zu drei Spalten: Die Brezel braucht ihr 3×3-Raster auch bei 320 px.
          style={zones ? { gridTemplateColumns: `repeat(${Math.max(1, Math.min(3, task.columns ?? 2))}, minmax(0, 1fr))` } : undefined}
        >
          {(task.options ?? []).map((option) => (
            <form action={familiepartyMinigameInputAction} key={option.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="choice" />
              <input type="hidden" name="value" value={option.id} />
              <SekundaerKnopf
                type="submit"
                className={zones ? "fp-pad__zone" : "fp-pad__choice-photo"}
                disabled={task.disabled}
              >
                {option.image ? (
                  <img src={option.image.src} alt={option.image.alt} loading="lazy" />
                ) : null}
                <span>{option.label}</span>
              </SekundaerKnopf>
            </form>
          ))}
        </div>
        <p className="gamepad__hint">{task.status}</p>
      </MinispielRahmen>
    );
  }

  return (
    <MinispielRahmen task={task}>
      {task.memoryStep === "bet" ? (
        <div className="fp-pad__choices fp-pad__choices--small">
          {(task.options ?? []).map((option) => (
            <form action={familiepartyMinigameInputAction} key={option.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="bet" />
              <input type="hidden" name="value" value={option.id} />
              <SekundaerKnopf type="submit" disabled={task.disabled}>{option.label}</SekundaerKnopf>
            </form>
          ))}
        </div>
      ) : (
        <div className="fp-pad__cellgrid fp-pad__cellgrid--symbols">
          {(task.options ?? []).map((option) => (
            <form action={familiepartyMinigameInputAction} key={option.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="pick" />
              <input type="hidden" name="value" value={option.id} />
              <SekundaerKnopf type="submit" className="fp-pad__cell" disabled={task.disabled} aria-label={`Symbol ${option.label}`}>{option.label}</SekundaerKnopf>
            </form>
          ))}
        </div>
      )}
      <p className="gamepad__hint">{task.status}</p>
    </MinispielRahmen>
  );
}

function MinigamePanel({
  fp,
  code,
  meId,
  now,
  isHost,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  meId: string;
  now: number;
  isHost: boolean;
}) {
  const mounted = useMounted();
  const game = fp.minigame;
  const clock = useClock(game?.status === "lauf" || game?.status === "uebung");
  if (!game) return null;
  const result = game.result;
  const effectiveNow = Math.max(now, clock);
  const task = game.phone
    ? {
        ...game.phone,
        // Die Server-Sicht kann während des Countdowns entstanden sein. Die
        // lokale Uhr öffnet die Eingabe, sobald das Serverfenster beginnt.
        availableAt: game.phone.availableAt ?? game.countdownEndsAt,
        disabled:
          game.phone.disabled &&
          !(
            !game.phone.submitted &&
            effectiveNow >= (game.phone.availableAt ?? game.countdownEndsAt)
          ),
      }
    : null;
  return (
    <Karte as="section"
      className={`fp-pad__minigame${task ? " fp-pad__minigame--rahmen" : ""}`}
      aria-live="polite"
      aria-label="Minispiel"
    >
      {/* Runde BD: während der Aufgabe zeigt der gemeinsame Rahmen Kicker und
          Titel. Die alte Kopfzeile bleibt für Wetten, Auswahl und Übungsangebot. */}
      {task ? null : (
        <>
          <p className="fp-pad__kicker">
            Minispiel ·{" "}
            {game.status === "uebung"
              ? "Übung"
              : game.mode === "team"
                ? "Team"
                : game.mode === "duel"
                  ? "Duell"
                  : "Jeder gegen jeden"}
          </p>
          <h3>{game.title}</h3>
        </>
      )}
      {game.status === "uebung" ? (
        <p className="fp-practice-band" role="status">
          Übung · zählt nicht
        </p>
      ) : null}
      {game.status === "angebot" ? (
        <FamiliePartyPracticeOffer
          gameId={game.gameId}
          code={code}
          playerId={meId}
          view="pad"
        />
      ) : null}
      {task?.image ? (
        <figure className="fp-pad__photo">
          <img src={task.image.src} alt={task.image.alt} loading="lazy" />
        </figure>
      ) : null}
      {game.status === "uebung" && game.practice?.result ? (
        <div className="fp-practice-result">
          <p className="gamepad__hint">Übung vorbei. Kein Taler, kein Rekord – nur euer Kernwert.</p>
          <ul className="fp-pad__odds">
            {game.practice.result.rows.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.value}</strong>
              </li>
            ))}
          </ul>
          {game.practice.result.hitRate ? (
            <p className="gamepad__hint">Trefferquote: {game.practice.result.hitRate}</p>
          ) : null}
          <p className="gamepad__hint">{game.practice.result.goal}</p>
          {isHost ? (
            <form action={familiepartyPracticeAction} className="fp-practice-offer__buttons">
              <input type="hidden" name="code" value={code} />
              <SekundaerKnopf type="submit" name="action" value="nochmal" >
                Nochmal üben
              </SekundaerKnopf>
              {game.practice.canContinue ? (
                <PrimaerKnopf type="submit" name="action" value="weiter" >
                  Jetzt echt spielen
                </PrimaerKnopf>
              ) : null}
            </form>
          ) : (
            <p className="gamepad__hint">Weiter bestätigt die Gastgeber-Person am Handy.</p>
          )}
        </div>
      ) : game.status === "auswahl" ? (
        game.chooserId === meId ? (
          <>
            <p className="fp-pad__duel-time">
              Du wählst · noch {secondsLeft(game.choiceEndsAt ?? effectiveNow, effectiveNow)} Sekunden
            </p>
            <FamiliePartyCard faceDown size="phone" />
            <form action={familiepartyChoiceAction} className="fp-choice__cards fp-choice__cards--pad">
              <input type="hidden" name="code" value={code} />
              {game.choices.map((choice) => (
                <SekundaerKnopf
                  key={choice.index}
                  type="submit"
                  name="index"
                  value={choice.index}
                  className="fp-choice__card"
                >
                  <span className="fp-choice__form">
                    {choice.form === "time" ? "Zeit" : choice.form === "race" ? "Rennen" : choice.form === "survival" ? "Überleben" : "Schätzen"}
                  </span>
                  <strong>{choice.durationSec} Sekunden</strong>
                  <span className="fp-choice__reward">
                    {choice.reward === "duell" ? "Duell mit Einsatz" : "Normale Punkte"}
                  </span>
                </SekundaerKnopf>
              ))}
            </form>
          </>
        ) : (
          <p className="fp-pad__status" role="status">
            {game.chooserName ?? "Die aktive Person"} wählt …
          </p>
        )
      ) : game.status === "wetten" ? (
        <>
          <p className="fp-pad__duel-time">
            {game.form === "time" ? "Zeitspiel" : game.form === "race" ? "Rennen" : game.form === "survival" ? "Überleben" : "Schätzen"} · Wettfenster: noch {secondsLeft(game.bettingEndsAt, effectiveNow)} Sekunden
          </p>
          <ul className="fp-pad__odds">
            {game.entrants.map((entry) => (
              <li key={entry.id}>
                <span>{entry.name}</span>
                <strong>Quote {entry.odds.toFixed(1).replace(".", ",")}</strong>
              </li>
            ))}
          </ul>
          {game.myBet ? (
            <p className="fp-pad__status">
              Dein Einsatz: {game.myBet.stake} Taler auf {game.myBet.pickName} · Quote{" "}
              {game.myBet.odds.toFixed(1).replace(".", ",")}
            </p>
          ) : (
            <form action={familiepartyBetAction} className="fp-pad__bet">
              <input type="hidden" name="code" value={code} />
              <label>
                <span>Wette auf</span>
                <select name="pick" defaultValue={meId}>
                  {game.entrants.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.odds.toFixed(1).replace(".", ",")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Einsatz</span>
                <select name="stake" defaultValue="2">
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {value} Taler
                    </option>
                  ))}
                </select>
              </label>
              <PrimaerKnopf type="submit" >
                Wette setzen
              </PrimaerKnopf>
            </form>
          )}
        </>
      ) : game.status === "lauf" || game.status === "uebung" ? (
        effectiveNow < game.countdownEndsAt ? (
          <p className="fp-pad__status" role="status" aria-live="assertive">
            {mounted
              ? `Das Spiel startet in ${secondsLeft(game.countdownEndsAt, effectiveNow)} Sekunden.`
              : "Das Spiel startet gleich."}{" "}
            Nichts tippen: Halte das Handy bereit, die Aufgabe kommt von selbst.
          </p>
        ) : fp.tvPlayerId === meId ? (
          <p className="fp-pad__status" role="status">
            Du steuerst dieses Rennen am TV: Pfeiltasten links/rechts, Leertaste zum Tippen oder Halten.
          </p>
        ) : task ? (
          <MinigamePad task={task} code={code} />
        ) : (
          <p className="fp-pad__status">Du schaust zu. Die anderen spielen gerade.</p>
        )
      ) : result ? (
        <>
          <p className="fp-pad__status" role="status">
            {result.ranking.length > 0
              ? result.ranking.map((row) => `${row.name}: +${row.award} Taler`).join(" · ")
              : "Diesmal ohne gültige Wertung."}
          </p>
          {result.recordLine ? (
            <p className="gamepad__hint">
              <RecordTone active={result.newRecordIds.includes(meId)} />
              {result.newRecordIds.includes(meId) ? "Neuer Rekord! " : ""}
              {result.recordLine}
            </p>
          ) : null}
          {result.solution ? <p className="gamepad__hint">Auflösung: {result.solution}</p> : null}
          {result.consolationIds.includes(meId) ? (
            <p className="gamepad__hint">Trost-Taler: +1 Taler, weil du unter 5 Talern lagst.</p>
          ) : null}
        </>
      ) : null}
    </Karte>
  );
}

function InventoryPanel({
  fp,
  room,
  meId,
  code,
  disabled,
}: {
  fp: PublicFamiliePartyState;
  room: PublicRoom;
  meId: string;
  code: string;
  disabled: boolean;
}) {
  const items = fp.inventory[meId] ?? [];
  const targets = room.players.filter((player) => player.id !== meId);
  return (
    <details className="fp-pad__drawer" open={items.length > 0}>
      <summary>
        Gepäck <span>{items.length}/3</span>
      </summary>
      {items.length === 0 ? (
        <p className="gamepad__hint">Noch leer. Im Shop gibt es Fahrkarte, Würfel und mehr.</p>
      ) : (
        <ul className="fp-pad__items">
          {items.map((id) => (
            <li key={id}>
              <div>
                <strong>{itemName(id)}</strong>
                <small>{fp.shop.find((item) => item.id === id)?.effect ?? ""}</small>
              </div>
              {id === "glueckswuerfel" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>Wurf</span>
                    <select name="value" defaultValue="6" disabled={disabled}>
                      {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    Würfeln
                  </SekundaerKnopf>
                </form>
              ) : id === "funkgeraet" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>An</span>
                    <select name="target" disabled={disabled}>
                      {targets.map((player) => (
                        <option key={player.id} value={player.id}>
                          {player.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Nachricht</span>
                    <input name="text" maxLength={140} placeholder="Kurze Nachricht" disabled={disabled} />
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    Funken
                  </SekundaerKnopf>
                </form>
              ) : id === "stadtplan" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>Weg</span>
                    <select name="route" disabled={disabled}>
                      <option value="shortcut">Abkürzung</option>
                      <option value="main">Hauptweg</option>
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    Wählen
                  </SekundaerKnopf>
                </form>
              ) : (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    Einsetzen
                  </SekundaerKnopf>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function ShopPanel({
  fp,
  code,
  meId,
  disabled,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  meId: string;
  disabled: boolean;
}) {
  const coins = fp.coins[meId] ?? 0;
  const count = (fp.inventory[meId] ?? []).length;
  return (
    <details className="fp-pad__drawer">
      <summary>
        Shop <span>{fp.shopLockReason ?? `${coins} Taler`}</span>
      </summary>
      <p className="gamepad__hint">
        Höchstens 3 Gegenstände und ein Kauf pro Runde. Kaufen nur, wenn du dran bist.
      </p>
      <FamiliePartyShop
        items={fp.shop}
        coins={coins}
        keys={fp.keys[meId] ?? null}
        label="Shop am Handy"
        buy={{
          code,
          carried: count,
          maxCarried: 3,
          disabled,
          lockReason: fp.shopLockReason,
        }}
      />
    </details>
  );
}

function JunctionPanel({
  fp,
  code,
  meId,
}: {
  fp: PublicFamiliePartyState;
  code: string;
  meId: string;
}) {
  const junction = fp.junction;
  const [selected, setSelected] = useState(0);
  const panel = useRef<HTMLElement | null>(null);
  const targetButtons = () =>
    Array.from(panel.current?.querySelectorAll<HTMLButtonElement>(".fp-junction__target") ?? []);
  const options = junction?.options ?? [];
  const mine = junction?.playerId === meId;

  useEffect(() => {
    setSelected(0);
    panel.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [junction?.nodeId, junction?.playerId]);

  useEffect(() => {
    if (!mine || options.length === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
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
  }, [mine, options.length, selected]);

  if (!junction) return null;

  return (
    <section ref={panel} className="fp-junction fp-pad__junction" aria-live="assertive" aria-label="Wegwahl">
      <p className="fp-pad__kicker">Gabelung · {boardJunctionName(junction.nodeId)}</p>
      <h3>{mine ? "Welchen Weg nimmst du?" : "Wegwahl läuft"}</h3>
      <p className="fp-junction__hint">
        {mine
          ? `Noch ${junction.remainingSteps} ${junction.remainingSteps === 1 ? "Schritt" : "Schritte"}. Pfeiltasten wählen, Enter bestätigt.`
          : `${fp.turnName ?? "Die aktive Person"} wählt am Handy oder am TV.`}
      </p>
      <div className="fp-junction__targets">
        {options.map((option, index) => {
          const edge = boardOutgoingEdges(junction.nodeId).find((entry) => entry.to === option.to);
          const route = edge?.route ?? (option.shortcut ? "Abkürzung" : "Hauptweg");
          const folge = edge?.consequence ?? "";
          return (
            <form key={option.to} action={familiepartyJunctionAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="to" value={option.to} />
              <SekundaerKnopf
                type="submit"
                className={`fp-junction__target${selected === index ? " is-selected" : ""}`}
                onClick={() => setSelected(index)}
                disabled={!mine}
              >
                <span className="fp-junction__label">{option.label}</span>
                <span className="fp-junction__meta">
                  {route} · {option.cost > 0 ? `${option.cost} Taler` : "kostenlos"}
                </span>
                {folge ? <span className="fp-junction__meta">{folge}</span> : null}
              </SekundaerKnopf>
            </form>
          );
        })}
      </div>
    </section>
  );
}

/** Handy-Controller: eine klare Aktion, Gepäck und Shop bleiben aufklappbar. */
export default function FamiliePartyPad({
  room,
  meId,
  isHost,
  code,
  zollAction = familiepartyZollAction,
  handAction,
  duellPing = true,
}: Props) {
  const fp = room.familieparty;
  const fpImpuls = useSpielImpuls("familieparty", fp ? [`Runde ${fp.round}`] : []);
  useEffect(() => {
    document.body.classList.toggle("r-fp-minigame", Boolean(fp?.minigame));
    return () => document.body.classList.remove("r-fp-minigame");
  }, [fp?.minigame]);
  const finalClock = useClock(
    room.phase === "finale" && fp?.finale?.status === "lauf",
  );
  const zugSperre = useZugSperre(fp, meId);
  const router = useRouter();
  const { prefs, bereit, setTon, setBewegung } = useFeedback("pad");
  // Vibration nur, wo der Browser sie erlaubt; sonst bleibt es still.
  const vibration = useVibration(fp, meId, prefs.bewegung);
  if (!fp) return <Laden label="Die Stadtkarte wird geladen …" />;

  const me = room.players.find((player) => player.id === meId) ?? null;
  if (!me) {
    return (
      <Leer
        title="Du bist nicht in dieser Runde."
        text="Öffne den Code am TV neu oder tritt am Handy bei."
        symbol="user"
      />
    );
  }
  const myTurn = fp.turnId === meId;
  const myKeys = fp.keys[meId];
  const myPosition = fp.positions[meId] ?? 0;
  const myField = fp.currentField;
  const myFieldNumber = myPosition + 1;
  const myCoins = fp.coins[meId] ?? 0;
  const busy = Boolean(fp.duel || fp.minigame);
  const setztAus = fp.skipTurns > 0;
  const canAct =
    myTurn && !busy && !setztAus && (room.phase === "wurf" || room.phase === "feld");
  const canStartMinigame = canAct && myField?.kind === "event";

  if (room.phase === "finale" || room.phase === "ergebnis") {
    const finale = fp.finale;
    const now = Math.max(room.now, finalClock);
    const myFinale = finale?.order.find((row) => row.playerId === meId);
    const myResult = fp.result?.rows.find((row) => row.playerId === meId);
    const resultTotal = room.players.length;
    const isAtGate = finale?.status === "lauf" && finale.currentPlayerId === meId;
    return (
      <div className="gamepad__body fp-pad fp-pad--finale">
        {finale?.status === "lauf" ? (
          <p className="gamepad__meta">Finale · Schleuse Horkheim</p>
        ) : null}
        {finale?.status === "lauf" ? (
          <FeedbackSchalter
            ton={prefs.ton}
            bewegung={prefs.bewegung}
            bereit={bereit}
            setTon={setTon}
            setBewegung={setBewegung}
            kompakt
          />
        ) : null}

        <h2 className="fp-pad__title">
          {finale?.status === "ergebnis" || room.phase === "ergebnis"
            ? `Du bist ${myResult?.place ?? "?"}. von ${resultTotal}`
            : isAtGate
              ? "Du bist am Schleusentor"
              : `${finale?.currentName ?? "Jemand"} ist am Tor`}
        </h2>
        {finale?.status === "lauf" ? (
          <p className="fp-pad__status" role="status" aria-live="assertive">
            {isAtGate
              ? finale.retryPending
                ? "Verpasst. Nutze die Schleusen-Marke für einen zweiten Versuch."
                : "Tippe, wenn das Tor am TV offen ist."
              : "Du siehst die Bühne am TV. Warte auf deinen Versuch."}
          </p>
        ) : null}

        {finale?.status === "lauf" ? (
          <>
            <Karte as="div" className="fp-pad__own" aria-label="Dein Stand">
              <span>{myFinale?.keys ?? total(myKeys)} Schlüssel</span>
              <span>{myFinale?.hits ?? 0} Finaltreffer</span>
              <span>Durchgang {Math.min(finale.gate + 1, finale.gates)} von {finale.gates}</span>
            </Karte>
            {isAtGate ? (
              <>
                <p className="fp-pad__finale-time">
                  Noch {secondsLeft(finale.turnEndsAt, now)}{" "}
                  {secondsLeft(finale.turnEndsAt, now) === 1 ? "Sekunde" : "Sekunden"}
                </p>
                {finale.retryPending ? (
                  myFinale?.hasMarker && !finale.retryUsed ? (
                    <form action={familiepartyFinaleRetryAction}>
                      <input type="hidden" name="code" value={code} />
                      <PrimaerKnopf type="submit" className="fp-pad__bigtap">
                        Schleusen-Marke einsetzen
                      </PrimaerKnopf>
                    </form>
                  ) : (
                    <p className="gamepad__hint">Keine Marke im Gepäck. Der Zug geht weiter.</p>
                  )
                ) : (
                  <form action={familiepartyFinaleTapAction}>
                    <input type="hidden" name="code" value={code} />
                    <PrimaerKnopf type="submit" className="fp-pad__bigtap">
                      JETZT TIPPEN
                    </PrimaerKnopf>
                  </form>
                )}
              </>
            ) : (
              <p className="gamepad__hint">Die Reihenfolge folgt den Schlüsseln. Wer vorn liegt, steht zuerst am Tor.</p>
            )}
            <ol className="fp-pad__finale-order">
              {finale.order.map((row, index) => (
                <li key={row.playerId} className={row.isCurrent ? "is-current" : ""}>
                  <span>{index + 1}.</span>
                  <strong>{row.name}</strong>
                  <span>{row.keys} Schlüssel</span>
                  <span>{row.hits} Treffer</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {room.phase === "ergebnis" || finale?.status === "ergebnis" ? (
          <PrimaerKnopf href="/bereich/spiele">
            Zum Menü
          </PrimaerKnopf>
        ) : null}
      </div>
    );
  }

  if (zugSperre) {
    return (
      <div className="gamepad__body fp-pad fp-pad--sperre">
        <p className="gamepad__meta">
          Runde {fp.round} von {fp.totalRounds}
        </p>
        <h2 className="fp-pad__title">{me.name} zieht</h2>
        <p className="fp-pad__status" role="status" aria-live="polite">
          Der Zug läuft am TV. Danach bestätigst du dein Feld.
        </p>
      <FeedbackSchalter
        ton={prefs.ton}
        bewegung={prefs.bewegung}
        bereit={bereit}
        setTon={setTon}
        setBewegung={setBewegung}
        kompakt
      />

        <form action={familiepartySkipAction} className="fp-pad__roll">
          <input type="hidden" name="code" value={code} />
          <PrimaerKnopf type="submit" className="fp-pad__roll-button">
            Beat überspringen
          </PrimaerKnopf>
        </form>
      </div>
    );
  }

  const fieldPanel = fp.lastField ? (
    <Karte as="div" className="fp-pad__field" key={`${fp.lastField.fieldId}-${room.round}-${fp.turnId}`}>
      <p className="gamepad__hint">
        {fp.lastField.kind === "key" ? "Schlüsselfeld" : "Feld"} · {fp.lastField.name}
      </p>
      <p className="fp-pad__field-text">{fp.lastField.text}</p>
      {fp.lastField.reward ? (
        <p className="fp-pad__reward" role="status" aria-live="polite">
          {fp.lastField.reward}
          {fp.lastField.doubled ? " · letzte Runde zählt doppelt" : ""}
        </p>
      ) : null}
      {fp.lastField.shortcut ? (
        <p className="gamepad__hint">Abkürzung: {fp.lastField.shortcut}</p>
      ) : null}
    </Karte>
  ) : null;

  const handBlocked =
    fp.zoll && fp.zoll.offen === null
      ? "Erst den Zoll entscheiden."
      : fp.encounter
        ? "Erst die Begegnung abschließen."
        : room.phase === "gabelung"
          ? "Erst die Gabelung wählen."
          : null;

  return (
    <div
      className={`gamepad__body fp-pad${prefs.bewegung ? "" : " fp-pad--still"}${fp.minigame ? " fp-pad--minigame" : ""}`}
      data-bewegung={prefs.bewegung ? "an" : "aus"}
      data-ton={prefs.ton ? "an" : "aus"}
    >
      <div className="fp-pad__top">
        <p className="gamepad__meta">
          Runde {fp.round} von {fp.totalRounds} · {fp.modeLabel}
        </p>
        <p className="fp-pad__coins">{myCoins} Taler</p>
      </div>

      {fp.duel || fp.lastDuel ? (
        <DuelPanel fp={fp} code={code} now={room.now} ping={duellPing} />
      ) : null}

      {!fp.duel ? <HandkartenLeiste
        code={code}
        meId={meId}
        handAction={handAction}
        cards={fp.hand ?? []}
        players={room.players}
        coins={myCoins}
        phase={room.phase}
        myTurn={myTurn}
        busy={busy}
        blockedReason={handBlocked}
      /> : null}

      <FeedbackSchalter
        ton={prefs.ton}
        bewegung={prefs.bewegung}
        bereit={bereit}
        setTon={setTon}
        setBewegung={setBewegung}
        kompakt
      />

      <Karte as="div" className="fp-pad__own" aria-label="Dein Stand">
        <span>{total(myKeys)} Schlüssel</span>
        <span>Feld {myFieldNumber} von 20</span>
        <span>{myCoins} Taler</span>
        <span>{fp.sterne[meId] ?? 0} Sterne</span>
      </Karte>
      {total(myKeys) > 0 ? <p className="fp-pad__keys">{keyText(myKeys)}</p> : null}

      {fp.zoll && fp.zoll.offen === null ? (
        <Karte as="section" className="fp-pad__zoll" aria-label="Zoll am Neckarsteg">
          <p className="fp-pad__zoll-kicker">Wendepunkt · Neckarsteg-Zoll</p>
          {fp.zoll.playerId === meId ? (
            <>
              <p className="fp-pad__zoll-text">Du entscheidest für alle.</p>
              <form
                action={zollAction}
                onSubmit={() => window.setTimeout(() => router.refresh(), 400)}
              >
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="offen" value="1" />
                <PrimaerKnopf type="submit" className="fp-pad__zoll-btn">
                  Brücke öffnen · alle +1 Taler
                </PrimaerKnopf>
              </form>
              <form
                action={zollAction}
                onSubmit={() => window.setTimeout(() => router.refresh(), 400)}
              >
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="offen" value="0" />
                <SekundaerKnopf type="submit" className="fp-pad__zoll-btn">
                  Zoll kassieren · du +4, andere −1
                </SekundaerKnopf>
              </form>
            </>
          ) : (
            <p className="fp-pad__zoll-text">
              {fp.zoll.name} entscheidet am TV. Du siehst das Ergebnis dort.
            </p>
          )}
        </Karte>
      ) : null}

      {setztAus ? (
        <p className="fp-pad__skip" role="status" aria-live="assertive">
          <strong>Du setzt diese Runde aus.</strong>
          <span>
            Grund: {fp.lastSkip?.playerId === meId ? fp.lastSkip.reason : "Ereigniskarte"}
          </span>
        </p>
      ) : null}

      <p className="fp-pad__status fp-pad__announce" role="status" aria-live="polite">
        {fp.lastEvent}
      </p>

      {fp.minigame ? <MinigamePanel fp={fp} code={code} meId={meId} now={room.now} isHost={isHost} /> : null}
      {room.phase === "gabelung" && !busy ? <JunctionPanel fp={fp} code={code} meId={meId} /> : null}

      {!busy && room.phase === "wurf" ? (
        <>
          <p className="fp-pad__status" role="status" aria-live="polite">
            {myTurn
              ? `Du bist dran. ${myField?.name ?? "Stadtkarte"} wartet.`
              : `Warte auf ${fp.turnName ?? "die nächste Person"}.`}
          </p>
          {myTurn ? (
            <>
              <form action={familiepartyRollAction} className="fp-pad__roll">
                <input type="hidden" name="code" value={code} />
                <PrimaerKnopf
                  type="submit"
                  className="fp-pad__roll-button"
                  onClick={() => vibration.wurf()}
                >
                  <Icon name="refresh" size={22} />
                  Würfeln
                </PrimaerKnopf>
              </form>
              {fp.freeRollAvailable ? (
                <form action={familiepartyFreeRollAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <SekundaerKnopf type="submit" className="fp-pad__free-button">
                    Gratiswurf · einmal pro Partie
                  </SekundaerKnopf>
                </form>
              ) : null}
              {canStartMinigame ? (
                <form action={familiepartyMinigameAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <SekundaerKnopf type="submit" >
                    Glücksrunde starten · 5 Sekunden Wetten
                  </SekundaerKnopf>
                </form>
              ) : null}
              {fp.duelTargets.length > 0 ? (
                <form action={familiepartyDuelAction} className="fp-pad__duelform">
                  <input type="hidden" name="code" value={code} />
                  <label>
                    <span>Duell gegen</span>
                    <select name="target">
                      {fp.duelTargets.map((target) => (
                        <option key={target.id} value={target.id}>
                          {target.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Einsatz</span>
                    <select name="stake" defaultValue="2">
                      {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                        <option key={value} value={value}>
                          {value} Taler
                        </option>
                      ))}
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" >
                    Duell fordern
                  </SekundaerKnopf>
                </form>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {!busy && room.phase === "feld" ? (
        <>
          <p className="fp-pad__status" role="status" aria-live="polite">
            {myTurn
              ? "Dein Feld ist ausgelöst. Bestätige und gib den Zug weiter."
              : `Warte auf ${fp.turnName ?? "die andere Person"} am Feld.`}
          </p>
          {myTurn ? fieldPanel : null}
          {myTurn && fp.encounter ? (
            <Karte as="div" className="fp-pad__encounter">
              <p>
                Begegnung: {fp.encounter.amount} Taler oder Bukowski-Armband. Ohne Armband zahlst du
                beim Weitergehen.
              </p>
              {(fp.inventory[meId] ?? []).includes("bukowski") ? (
                <form action={familiepartyUseItemAction}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value="bukowski" />
                  <SekundaerKnopf type="submit" >
                    Armband nutzen
                  </SekundaerKnopf>
                </form>
              ) : null}
            </Karte>
          ) : null}
          {myTurn ? (
            <>
              {canStartMinigame ? (
                <form action={familiepartyMinigameAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <SekundaerKnopf type="submit" >
                    Glücksrunde starten · 5 Sekunden Wetten
                  </SekundaerKnopf>
                </form>
              ) : null}
              <form action={familiepartyFieldAction} className="fp-pad__next">
                <input type="hidden" name="code" value={code} />
                <PrimaerKnopf type="submit" >
                  Weiter
                </PrimaerKnopf>
              </form>
            </>
          ) : null}
        </>
      ) : null}

      {!myTurn && !busy ? (
        <p className="gamepad__hint">Du kannst Gepäck und Shop nur am eigenen Zug bedienen.</p>
      ) : null}

      <InventoryPanel fp={fp} room={room} meId={meId} code={code} disabled={!canAct} />
      <ShopPanel fp={fp} code={code} meId={meId} disabled={!canAct} />

      <p className="gamepad__hint">
        {fp.lastRoundDouble && fp.round >= fp.totalRounds
          ? "Letzte fünf Runden: Taler auf Feldern zählen doppelt."
          : fp.lastRoundDouble
            ? "Die letzten fünf Runden verdoppeln Taler auf Feldern."
            : "Wer führt, trägt die Laterne. Verfolger bekommen bei 1 oder 2 Aufwind."}
      </p>
      {fp.drinks ? (
        <p className="gamepad__hint">Trinkspiel ist freiwillig. Wasser zählt immer, niemand fällt raus.</p>
      ) : null}
      <SpielBuehne
        spiel="familieparty"
        handy
        zustand={fp.result ? "SIEG_FREUDE" : fp.minigame?.status === "lauf" ? "AKTION" : "AKTIV_BEREIT"}
        impuls={fpImpuls}
        sieg={Boolean(fp.result)}
      />
    </div>
  );
}
