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
import { uebersetzePhoneTask } from "@/lib/familieparty/minigames/i18n";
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
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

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
  const s = sFuer(useSprache());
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
    <Karte as="section" className={`fp-pad__duel${done ? " is-done" : ""}`} aria-live="assertive" aria-label={s("Duell")}>
      <p className="fp-pad__kicker">
        {s("Duell · Best of 3 · Einsatz {n} Ruhm", { n: shown.stake })}
      </p>
      <h3 className="fp-pad__duel-title">
        <span>{shown.challengerName}</span>
        <strong aria-label={s("Stand {a} zu {b}", { a: winsChallenger, b: winsTarget })}>
          {winsChallenger}:{winsTarget}
        </strong>
        <span>{shown.targetName}</span>
      </h3>

      {done ? (
        <>
          <p className="fp-pad__status" role="status">
            {shown.winnerName
              ? s("{name} gewinnt das Duell.", { name: shown.winnerName })
              : s("Das Duell ist vorbei.")}
          </p>
          <p className="gamepad__hint">{shown.message ? s(shown.message) : s("Kein Einsatz fällig.")}</p>
        </>
      ) : duel.phase === "bereit" ? (
        <>
          <p className="fp-pad__duel-time">
            {s("Noch {n} s · ohne Bereit startet das Duell trotzdem.", { n: secondsLeft(duel.readyEndsAt, jetzt) })}
          </p>
          {participant ? (
            duel.ready[myRole === "target" ? duel.targetId : duel.challengerId] ? (
              <p className="fp-pad__status">{s("Du bist bereit. Warte auf {name} …", { name: otherName })}</p>
            ) : (
              <form action={familiepartyDuelReadyAction}>
                <input type="hidden" name="code" value={code} />
                <PrimaerKnopf type="submit" className="fp-pad__duel-main">
                  {s("Bereit")}
                </PrimaerKnopf>
              </form>
            )
          ) : (
            <p className="fp-pad__status">{s("Du siehst zu. Nur die beiden Duellpersonen drücken.")}</p>
          )}
        </>
      ) : duel.phase === "countdown" ? (
        <p className="fp-pad__duel-count" aria-label={s("Countdown")}>
          {Math.max(1, Math.ceil((duel.countdownEndsAt - jetzt) / 1000))}
        </p>
      ) : duel.phase === "ergebnis" ? (
        <>
          <p className="fp-pad__status" role="status">
            {duel.roundDraw
              ? s("Runde {n}: Gleichstand.", { n: duel.round })
              : s("{name} gewinnt Runde {n}.", { name: duel.roundWinnerId === duel.challengerId ? duel.challengerName : duel.targetName, n: duel.round })}
          </p>
          <p className="fp-pad__duel-score">
            {s("Du {a} · {name} {b}", { a: myScoreOf(duel, myRole), name: otherName, b: myScoreOf(duel, myRole, true) })}
          </p>
          <p className="gamepad__hint">{s("Gleich geht es weiter …")}</p>
        </>
      ) : participant ? (
        <>
          <p className="fp-pad__duel-game">
            {s("Runde {n}", { n: duel.round })} · {s(duel.currentGameName ?? "")}
          </p>
          <p className="gamepad__hint">{s(duel.instruction ?? "")}</p>
          <p className="fp-pad__duel-score">
            {s("Du {a}:{b} {name}", { a: myWins, b: otherWins, name: otherName })}
          </p>
          <DuelInput duel={duel} code={code} myRole={myRole} now={jetzt} />
        </>
      ) : (
        <>
          <p className="fp-pad__duel-game">
            {s("Runde {n}", { n: duel.round })} · {s(duel.currentGameName ?? "")}
          </p>
          <p className="fp-pad__status">{s("Du siehst zu. Der Stand läuft am TV.")}</p>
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
  const s = sFuer(useSprache());
  const input = duel.myInput;
  const progress = duel.myProgress;
  const game = duel.currentGameId;
  if (!game) return null;

  if (game === "reaktion") {
    if (input) return <p className="fp-pad__status">{s("Getippt. Warte auf die andere Person …")}</p>;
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
          {wartet ? s("Warte auf das Signal …") : s("JETZT")}
        </PrimaerKnopf>
      </form>
    );
  }
  if (game === "folge") {
    if (input?.completedAt) return <p className="fp-pad__status">{s("Folge geschafft. Warte auf die andere Person …")}</p>;
    return (
      <>
        <div className="fp-pad__duel-sequence" aria-label={s("Deine Folge")}>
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
                {s(symbol === "kreis" ? "Kreis" : symbol === "dreieck" ? "Dreieck" : "Stern")}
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
        {haelt ? s("Loslassen") : s("Halten")}
      </PrimaerKnopf>
      <p className="gamepad__hint">{s("Ziel: genau 2,0 Sekunden.")}</p>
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

function MinigamePad({ task: taskRoh, code }: { task: FamilyMinigamePhoneTask; code: string }) {
  const s = sFuer(useSprache());
  const task = uebersetzePhoneTask(taskRoh, s) ?? taskRoh;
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
                {s("HALTEN")}
              </PrimaerKnopf>
            ) : null}
            {task.controls.includes("release") ? (
              <form action={familiepartyMinigameInputAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="kind" value="release" />
                <PrimaerKnopf type="submit" disabled={task.disabled}>
                  {s("LOSLASSEN")}
                </PrimaerKnopf>
              </form>
            ) : null}
            {task.controls.includes("open") ? (
              <form action={familiepartyMinigameInputAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="kind" value="open" />
                <PrimaerKnopf type="submit" className="fp-pad__bigtap" disabled={task.disabled}>
                  {s("TOR ÖFFNEN")}
                </PrimaerKnopf>
              </form>
            ) : null}
          </div>
        ) : (
          <form action={familiepartyMinigameInputAction}>
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="kind" value="tap" />
            <PrimaerKnopf type="submit" className="fp-pad__bigtap" disabled={task.disabled}>
              {task.tapLabel ? s(task.tapLabel) : s(task.phase === "task" ? "JETZT TIPPEN" : "Bereit")}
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
            aria-label={s("Deine Zahl")}
            required
          />
          <PrimaerKnopf type="submit" disabled={task.disabled}>
            {s("Tippen")}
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
        <p className="gamepad__hint">{s("Fortschritt {a} von {b}", { a: task.progress ?? 0, b: task.sequenceLength ?? 0 })}</p>
        <div
          className="fp-pad__cellgrid"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(5, task.columns ?? 3))}, minmax(0, 1fr))` }}
          aria-label={s("Merkfolge")}
        >
          {felder.map((feld) => (
            <form action={familiepartyMinigameInputAction} key={feld.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="cell" />
              <input type="hidden" name="value" value={feld.id} />
              <SekundaerKnopf type="submit" className="fp-pad__cell" disabled={task.disabled} aria-label={s("Feld {x}", { x: feld.label })}>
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
          aria-label={s("Felderraster")}
        >
          {(task.options ?? []).map((option) => (
            <form action={familiepartyMinigameInputAction} key={option.id}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="kind" value="cell" />
              <input type="hidden" name="index" value={option.id} />
              <input type="hidden" name="value" value={option.id} />
              <SekundaerKnopf type="submit" className="fp-pad__gridcell" disabled={task.disabled} aria-label={s("Feld {x}", { x: option.label })}>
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
            aria-label={s("Wert in {x}", { x: unit })}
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
            {task.confirmLabel ? s(task.confirmLabel) : s("Bestätigen")}
          </PrimaerKnopf>
        </form>
        {task.disabled ? (
          <p className="gamepad__hint fp-pad__locked" role="status">
            {guessLocked
              ? s("Deine Schätzung steht: {range} {unit}. Warte auf die Auswertung.", { range, unit })
              : s("Noch gesperrt: die Schätzung startet erst, wenn der Countdown vorbei ist.")}
          </p>
        ) : (
          <p className="gamepad__hint">{s("Schieber stellen, dann „{x}“ drücken.", { x: task.confirmLabel ? s(task.confirmLabel) : s("Bestätigen") })}</p>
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
            aria-label={s("Kleiner")}
          >
            <Icon name="chevron-left" size={22} />
          </SekundaerKnopf>
          <output aria-live="polite">{slider}</output>
          <SekundaerKnopf
            type="button"
            className="fp-pad__slider-btn"
            disabled={task.disabled || slider >= (task.max ?? 10)}
            onClick={() => setSlider((value) => Math.min(task.max ?? 10, value + 1))}
            aria-label={s("Größer")}
          >
            <Icon name="chevron-right" size={22} />
          </SekundaerKnopf>
        </div>
        <form action={familiepartyMinigameInputAction}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="kind" value="slider" />
          <input type="hidden" name="value" value={slider} />
          <PrimaerKnopf type="submit" disabled={task.disabled}>{s("Hälfte setzen")}</PrimaerKnopf>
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
            aria-label={s("Deine Schätzung")}
            required
          />
          <PrimaerKnopf type="submit" disabled={task.disabled}>{s("Schätzen")}</PrimaerKnopf>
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
                      aria-label={s("{x} nach {dir}", { x: card.label, dir: s(direction === "up" ? "oben" : "unten") })}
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
          <PrimaerKnopf type="submit" disabled={task.disabled}>{s("Abgeben")}</PrimaerKnopf>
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
              <SekundaerKnopf type="submit" className="fp-pad__cell" disabled={task.disabled} aria-label={s("Symbol {x}", { x: option.label })}>{option.label}</SekundaerKnopf>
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
  const s = sFuer(useSprache());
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
      aria-label={s("Minispiel")}
    >
      {/* Runde BD: während der Aufgabe zeigt der gemeinsame Rahmen Kicker und
          Titel. Die alte Kopfzeile bleibt für Wetten, Auswahl und Übungsangebot. */}
      {task ? null : (
        <>
          <p className="fp-pad__kicker">
            {s("Minispiel")} ·{" "}
            {s(game.status === "uebung"
              ? "Übung"
              : game.mode === "team"
                ? "Team"
                : game.mode === "duel"
                  ? "Duell"
                  : "Jeder gegen jeden")}
          </p>
          <h3>{s(game.title)}</h3>
        </>
      )}
      {game.status === "uebung" ? (
        <p className="fp-practice-band" role="status">
          {s("Übung · zählt nicht")}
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
          <p className="gamepad__hint">{s("Übung vorbei. Kein Ruhm, kein Rekord – nur euer Kernwert.")}</p>
          <ul className="fp-pad__odds">
            {game.practice.result.rows.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.value}</strong>
              </li>
            ))}
          </ul>
          {game.practice.result.hitRate ? (
            <p className="gamepad__hint">{s("Trefferquote: {x}", { x: game.practice.result.hitRate })}</p>
          ) : null}
          <p className="gamepad__hint">{game.practice.result.goal}</p>
          {isHost ? (
            <form action={familiepartyPracticeAction} className="fp-practice-offer__buttons">
              <input type="hidden" name="code" value={code} />
              <SekundaerKnopf type="submit" name="action" value="nochmal" >
                {s("Nochmal üben")}
              </SekundaerKnopf>
              {game.practice.canContinue ? (
                <PrimaerKnopf type="submit" name="action" value="weiter" >
                  {s("Jetzt echt spielen")}
                </PrimaerKnopf>
              ) : null}
            </form>
          ) : (
            <p className="gamepad__hint">{s("Weiter bestätigt die Gastgeber-Person am Handy.")}</p>
          )}
        </div>
      ) : game.status === "auswahl" ? (
        game.chooserId === meId ? (
          <>
            <p className="fp-pad__duel-time">
              {s("Du wählst · noch {n} Sekunden", { n: secondsLeft(game.choiceEndsAt ?? effectiveNow, effectiveNow) })}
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
                    {s(choice.form === "time" ? "Zeit" : choice.form === "race" ? "Rennen" : choice.form === "survival" ? "Überleben" : "Schätzen")}
                  </span>
                  <strong>{s("{n} Sekunden", { n: choice.durationSec })}</strong>
                  <span className="fp-choice__reward">
                    {s(choice.reward === "duell" ? "Duell mit Einsatz" : "Normale Punkte")}
                  </span>
                </SekundaerKnopf>
              ))}
            </form>
          </>
        ) : (
          <p className="fp-pad__status" role="status">
            {s("{name} wählt …", { name: game.chooserName ?? s("Die aktive Person") })}
          </p>
        )
      ) : game.status === "wetten" ? (
        <>
          <p className="fp-pad__duel-time">
            {s("{form} · Wettfenster: noch {n} Sekunden", { form: s(game.form === "time" ? "Zeitspiel" : game.form === "race" ? "Rennen" : game.form === "survival" ? "Überleben" : "Schätzen"), n: secondsLeft(game.bettingEndsAt, effectiveNow) })}
          </p>
          <ul className="fp-pad__odds">
            {game.entrants.map((entry) => (
              <li key={entry.id}>
                <span>{entry.name}</span>
                <strong>{s("Quote {x}", { x: entry.odds.toFixed(1).replace(".", ",") })}</strong>
              </li>
            ))}
          </ul>
          {game.myBet ? (
            <p className="fp-pad__status">
              {s("Dein Einsatz: {stake} Ruhm auf {pick} · Quote {odds}", { stake: game.myBet.stake, pick: game.myBet.pickName, odds: game.myBet.odds.toFixed(1).replace(".", ",") })}
            </p>
          ) : (
            <form action={familiepartyBetAction} className="fp-pad__bet">
              <input type="hidden" name="code" value={code} />
              <label>
                <span>{s("Wette auf")}</span>
                <select name="pick" defaultValue={meId}>
                  {game.entrants.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.odds.toFixed(1).replace(".", ",")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{s("Einsatz")}</span>
                <select name="stake" defaultValue="2">
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {value} Ruhm
                    </option>
                  ))}
                </select>
              </label>
              <PrimaerKnopf type="submit" >
                {s("Wette setzen")}
              </PrimaerKnopf>
            </form>
          )}
        </>
      ) : game.status === "lauf" || game.status === "uebung" ? (
        effectiveNow < game.countdownEndsAt ? (
          <p className="fp-pad__status" role="status" aria-live="assertive">
            {mounted
              ? s("Das Spiel startet in {n} Sekunden.", { n: secondsLeft(game.countdownEndsAt, effectiveNow) })
              : s("Das Spiel startet gleich.")}{" "}
            {s("Nichts tippen: Halte das Handy bereit, die Aufgabe kommt von selbst.")}
          </p>
        ) : fp.tvPlayerId === meId ? (
          <p className="fp-pad__status" role="status">
            {s("Du steuerst dieses Rennen am TV: Pfeiltasten links/rechts, Leertaste zum Tippen oder Halten.")}
          </p>
        ) : task ? (
          <MinigamePad task={task} code={code} />
        ) : (
          <p className="fp-pad__status">{s("Du schaust zu. Die anderen spielen gerade.")}</p>
        )
      ) : result ? (
        <>
          <p className="fp-pad__status" role="status">
            {result.ranking.length > 0
              ? result.ranking.map((row) => s("{name}: +{n} Ruhm", { name: row.name, n: row.award })).join(" · ")
              : s("Diesmal ohne gültige Wertung.")}
          </p>
          {result.recordLine ? (
            <p className="gamepad__hint">
              <RecordTone active={result.newRecordIds.includes(meId)} />
              {result.newRecordIds.includes(meId) ? s("Neuer Rekord!") + " " : ""}
              {s(result.recordLine)}
            </p>
          ) : null}
          {result.solution ? <p className="gamepad__hint">{s("Auflösung: {x}", { x: s(result.solution) })}</p> : null}
          {result.consolationIds.includes(meId) ? (
            <p className="gamepad__hint">{s("Trost-Ruhm: +1 Ruhm, weil du unter 5 Ruhm lagst.")}</p>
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
  const s = sFuer(useSprache());
  const items = fp.inventory[meId] ?? [];
  const targets = room.players.filter((player) => player.id !== meId);
  return (
    <details className="fp-pad__drawer" open={items.length > 0}>
      <summary>
        {s("Gepäck")} <span>{items.length}/3</span>
      </summary>
      {items.length === 0 ? (
        <p className="gamepad__hint">{s("Noch leer. Im Shop gibt es Fahrkarte, Würfel und mehr.")}</p>
      ) : (
        <ul className="fp-pad__items">
          {items.map((id) => (
            <li key={id}>
              <div>
                <strong>{s(itemName(id))}</strong>
                <small>{s(fp.shop.find((item) => item.id === id)?.effect ?? "")}</small>
              </div>
              {id === "glueckswuerfel" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>{s("Wurf")}</span>
                    <select name="value" defaultValue="6" disabled={disabled}>
                      {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    {s("Würfeln")}
                  </SekundaerKnopf>
                </form>
              ) : id === "funkgeraet" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>{s("An")}</span>
                    <select name="target" disabled={disabled}>
                      {targets.map((player) => (
                        <option key={player.id} value={player.id}>
                          {player.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>{s("Nachricht")}</span>
                    <input name="text" maxLength={140} placeholder={s("Kurze Nachricht")} disabled={disabled} />
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    {s("Funken")}
                  </SekundaerKnopf>
                </form>
              ) : id === "stadtplan" ? (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <label>
                    <span>{s("Weg")}</span>
                    <select name="route" disabled={disabled}>
                      <option value="shortcut">{s("Abkürzung")}</option>
                      <option value="main">{s("Hauptweg")}</option>
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    {s("Wählen")}
                  </SekundaerKnopf>
                </form>
              ) : (
                <form action={familiepartyUseItemAction} className="fp-pad__itemform">
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value={id} />
                  <SekundaerKnopf type="submit" disabled={disabled}>
                    {s("Einsetzen")}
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
  const s = sFuer(useSprache());
  const coins = fp.coins[meId] ?? 0;
  const count = (fp.inventory[meId] ?? []).length;
  return (
    <details className="fp-pad__drawer">
      <summary>
        {s("Shop")} <span>{fp.shopLockReason ? s(fp.shopLockReason) : s("{n} Ruhm", { n: coins })}</span>
      </summary>
      <p className="gamepad__hint">
        {s("Höchstens 3 Gegenstände und ein Kauf pro Runde. Kaufen nur, wenn du dran bist.")}
      </p>
      <FamiliePartyShop
        items={fp.shop}
        coins={coins}
        keys={fp.keys[meId] ?? null}
        label={s("Shop am Handy")}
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
  const s = sFuer(useSprache());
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
    <section ref={panel} className="fp-junction fp-pad__junction" aria-live="assertive" aria-label={s("Wegwahl")}>
      <p className="fp-pad__kicker">{s("Gabelung")} · {boardJunctionName(junction.nodeId)}</p>
      <h3>{mine ? s("Welchen Weg nimmst du?") : s("Wegwahl läuft")}</h3>
      <p className="fp-junction__hint">
        {mine
          ? s("Noch {n} {schritt}. Pfeiltasten wählen, Enter bestätigt.", { n: junction.remainingSteps, schritt: s(junction.remainingSteps === 1 ? "Schritt" : "Schritte") })
          : s("{name} wählt am Handy oder am TV.", { name: fp.turnName ?? s("Die aktive Person") })}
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
  const s = sFuer(useSprache());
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
  if (!fp) return <Laden label={s("Die Stadtkarte wird geladen …")} />;

  const me = room.players.find((player) => player.id === meId) ?? null;
  if (!me) {
    return (
      <Leer
        title={s("Du bist nicht in dieser Runde.")}
        text={s("Öffne den Code am TV neu oder tritt am Handy bei.")}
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
          <p className="gamepad__meta">{s("Finale · Schleuse Horkheim")}</p>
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
            ? s("Du bist {n}. von {m}", { n: myResult?.place ?? "?", m: resultTotal })
            : isAtGate
              ? s("Du bist am Schleusentor")
              : s("{name} ist am Tor", { name: finale?.currentName ?? s("Jemand") })}
        </h2>
        {finale?.status === "lauf" ? (
          <p className="fp-pad__status" role="status" aria-live="assertive">
            {isAtGate
              ? finale.retryPending
                ? s("Verpasst. Nutze die Schleusen-Marke für einen zweiten Versuch.")
                : s("Tippe, wenn das Tor am TV offen ist.")
              : s("Du siehst die Bühne am TV. Warte auf deinen Versuch.")}
          </p>
        ) : null}

        {finale?.status === "lauf" ? (
          <>
            <Karte as="div" className="fp-pad__own" aria-label={s("Dein Stand")}>
              <span>{s("{n} Schlüssel", { n: myFinale?.keys ?? total(myKeys) })}</span>
              <span>{s("{n} Finaltreffer", { n: myFinale?.hits ?? 0 })}</span>
              <span>{s("Durchgang {a} von {b}", { a: Math.min(finale.gate + 1, finale.gates), b: finale.gates })}</span>
            </Karte>
            {isAtGate ? (
              <>
                <p className="fp-pad__finale-time">
                  {s("Noch {n} {einheit}", { n: secondsLeft(finale.turnEndsAt, now), einheit: s(secondsLeft(finale.turnEndsAt, now) === 1 ? "Sekunde" : "Sekunden") })}
                </p>
                {finale.retryPending ? (
                  myFinale?.hasMarker && !finale.retryUsed ? (
                    <form action={familiepartyFinaleRetryAction}>
                      <input type="hidden" name="code" value={code} />
                      <PrimaerKnopf type="submit" className="fp-pad__bigtap">
                        {s("Schleusen-Marke einsetzen")}
                      </PrimaerKnopf>
                    </form>
                  ) : (
                    <p className="gamepad__hint">{s("Keine Marke im Gepäck. Der Zug geht weiter.")}</p>
                  )
                ) : (
                  <form action={familiepartyFinaleTapAction}>
                    <input type="hidden" name="code" value={code} />
                    <PrimaerKnopf type="submit" className="fp-pad__bigtap">
                      {s("JETZT TIPPEN")}
                    </PrimaerKnopf>
                  </form>
                )}
              </>
            ) : (
              <p className="gamepad__hint">{s("Die Reihenfolge folgt den Schlüsseln. Wer vorn liegt, steht zuerst am Tor.")}</p>
            )}
            <ol className="fp-pad__finale-order">
              {finale.order.map((row, index) => (
                <li key={row.playerId} className={row.isCurrent ? "is-current" : ""}>
                  <span>{index + 1}.</span>
                  <strong>{row.name}</strong>
                  <span>{s("{n} Schlüssel", { n: row.keys })}</span>
                  <span>{s("{n} Treffer", { n: row.hits })}</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {room.phase === "ergebnis" || finale?.status === "ergebnis" ? (
          <PrimaerKnopf href="/bereich/spiele">
            {s("Zum Menü")}
          </PrimaerKnopf>
        ) : null}
      </div>
    );
  }

  if (zugSperre) {
    return (
      <div className="gamepad__body fp-pad fp-pad--sperre">
        <p className="gamepad__meta">
          {s("Runde {a} von {b}", { a: fp.round, b: fp.totalRounds })}
        </p>
        <h2 className="fp-pad__title">{s("{name} zieht", { name: me.name })}</h2>
        <p className="fp-pad__status" role="status" aria-live="polite">
          {s("Der Zug läuft am TV. Danach bestätigst du dein Feld.")}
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
            {s("Beat überspringen")}
          </PrimaerKnopf>
        </form>
      </div>
    );
  }

  const fieldPanel = fp.lastField ? (
    <Karte as="div" className="fp-pad__field" key={`${fp.lastField.fieldId}-${room.round}-${fp.turnId}`}>
      <p className="gamepad__hint">
        {s(fp.lastField.kind === "key" ? "Schlüsselfeld" : "Feld")} · {s(fp.lastField.name)}
      </p>
      <p className="fp-pad__field-text">{s(fp.lastField.text)}</p>
      {fp.lastField.reward ? (
        <p className="fp-pad__reward" role="status" aria-live="polite">
          {s(fp.lastField.reward)}
          {fp.lastField.doubled ? s(" · letzte Runde zählt doppelt") : ""}
        </p>
      ) : null}
      {fp.lastField.shortcut ? (
        <p className="gamepad__hint">{s("Abkürzung: {x}", { x: s(fp.lastField.shortcut) })}</p>
      ) : null}
    </Karte>
  ) : null;

  const handBlocked =
    fp.zoll && fp.zoll.offen === null
      ? s("Erst den Zoll entscheiden.")
      : fp.encounter
        ? s("Erst die Begegnung abschließen.")
        : room.phase === "gabelung"
          ? s("Erst die Gabelung wählen.")
          : null;

  return (
    <div
      className={`gamepad__body fp-pad${prefs.bewegung ? "" : " fp-pad--still"}${fp.minigame ? " fp-pad--minigame" : ""}`}
      data-bewegung={prefs.bewegung ? "an" : "aus"}
      data-ton={prefs.ton ? "an" : "aus"}
    >
      <div className="fp-pad__top">
        <p className="gamepad__meta">
          {s("Runde {a} von {b}", { a: fp.round, b: fp.totalRounds })} · {s(fp.modeLabel)}
        </p>
        <p className="fp-pad__coins">{s("{n} Ruhm", { n: myCoins })}</p>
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

      <Karte as="div" className="fp-pad__own" aria-label={s("Dein Stand")}>
        <span>{s("{n} Schlüssel", { n: total(myKeys) })}</span>
        <span>{s("Feld {a} von {b}", { a: myFieldNumber, b: 20 })}</span>
        <span>{s("{n} Ruhm", { n: myCoins })}</span>
        <span>{s((fp.sterne[meId] ?? 0) === 1 ? "{n} Stern" : "{n} Sterne", { n: fp.sterne[meId] ?? 0 })}</span>
      </Karte>
      {total(myKeys) > 0 ? <p className="fp-pad__keys">{s(keyText(myKeys))}</p> : null}

      {fp.zoll && fp.zoll.offen === null ? (
        <Karte as="section" className="fp-pad__zoll" aria-label={s("Zoll am Neckarsteg")}>
          <p className="fp-pad__zoll-kicker">{s("Wendepunkt · Neckarsteg-Zoll")}</p>
          {fp.zoll.playerId === meId ? (
            <>
              <p className="fp-pad__zoll-text">{s("Du entscheidest für alle.")}</p>
              <form
                action={zollAction}
                onSubmit={() => window.setTimeout(() => router.refresh(), 400)}
              >
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="offen" value="1" />
                <PrimaerKnopf type="submit" className="fp-pad__zoll-btn">
                  {s("Brücke öffnen · alle +1 Ruhm")}
                </PrimaerKnopf>
              </form>
              <form
                action={zollAction}
                onSubmit={() => window.setTimeout(() => router.refresh(), 400)}
              >
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="offen" value="0" />
                <SekundaerKnopf type="submit" className="fp-pad__zoll-btn">
                  {s("Zoll kassieren · du +4, andere −1")}
                </SekundaerKnopf>
              </form>
            </>
          ) : (
            <p className="fp-pad__zoll-text">
              {s("{name} entscheidet am TV. Du siehst das Ergebnis dort.", { name: fp.zoll.name })}
            </p>
          )}
        </Karte>
      ) : null}

      {setztAus ? (
        <p className="fp-pad__skip" role="status" aria-live="assertive">
          <strong>{s("Du setzt diese Runde aus.")}</strong>
          <span>
            {s("Grund: {x}", { x: s(fp.lastSkip?.playerId === meId ? fp.lastSkip.reason : "Ereigniskarte") })}
          </span>
        </p>
      ) : null}

      <p className="fp-pad__status fp-pad__announce" role="status" aria-live="polite">
        {s(fp.lastEvent)}
      </p>

      {fp.minigame ? <MinigamePanel fp={fp} code={code} meId={meId} now={room.now} isHost={isHost} /> : null}
      {room.phase === "gabelung" && !busy ? <JunctionPanel fp={fp} code={code} meId={meId} /> : null}

      {!busy && room.phase === "wurf" ? (
        <>
          <p className="fp-pad__status" role="status" aria-live="polite">
            {myTurn
              ? s("Du bist dran. {x} wartet.", { x: myField ? s(myField.name) : s("Stadtkarte") })
              : s("Warte auf {name}.", { name: fp.turnName ?? s("die nächste Person") })}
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
                  {s("Würfeln")}
                </PrimaerKnopf>
              </form>
              {fp.freeRollAvailable ? (
                <form action={familiepartyFreeRollAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <SekundaerKnopf type="submit" className="fp-pad__free-button">
                    {s("Gratiswurf · einmal pro Partie")}
                  </SekundaerKnopf>
                </form>
              ) : null}
              {canStartMinigame ? (
                <form action={familiepartyMinigameAction} className="fp-pad__free">
                  <input type="hidden" name="code" value={code} />
                  <SekundaerKnopf type="submit" >
                    {s("Glücksrunde starten · 5 Sekunden Wetten")}
                  </SekundaerKnopf>
                </form>
              ) : null}
              {fp.duelTargets.length > 0 ? (
                <form action={familiepartyDuelAction} className="fp-pad__duelform">
                  <input type="hidden" name="code" value={code} />
                  <label>
                    <span>{s("Duell gegen")}</span>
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
                          {value} Ruhm
                        </option>
                      ))}
                    </select>
                  </label>
                  <SekundaerKnopf type="submit" >
                    {s("Duell fordern")}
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
              ? s("Dein Feld ist ausgelöst. Bestätige und gib den Zug weiter.")
              : s("Warte auf {name} am Feld.", { name: fp.turnName ?? s("die andere Person") })}
          </p>
          {myTurn ? fieldPanel : null}
          {myTurn && fp.encounter ? (
            <Karte as="div" className="fp-pad__encounter">
              <p>
                {s("Begegnung: {n} Ruhm oder Bukowski-Armband. Ohne Armband zahlst du beim Weitergehen.", { n: fp.encounter.amount })}
              </p>
              {(fp.inventory[meId] ?? []).includes("bukowski") ? (
                <form action={familiepartyUseItemAction}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="item" value="bukowski" />
                  <SekundaerKnopf type="submit" >
                    {s("Armband nutzen")}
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
                    {s("Glücksrunde starten · 5 Sekunden Wetten")}
                  </SekundaerKnopf>
                </form>
              ) : null}
              <form action={familiepartyFieldAction} className="fp-pad__next">
                <input type="hidden" name="code" value={code} />
                <PrimaerKnopf type="submit" >
                  {s("Weiter")}
                </PrimaerKnopf>
              </form>
            </>
          ) : null}
        </>
      ) : null}

      {!myTurn && !busy ? (
        <p className="gamepad__hint">{s("Du kannst Gepäck und Shop nur am eigenen Zug bedienen.")}</p>
      ) : null}

      <InventoryPanel fp={fp} room={room} meId={meId} code={code} disabled={!canAct} />
      <ShopPanel fp={fp} code={code} meId={meId} disabled={!canAct} />

      <p className="gamepad__hint">
        {fp.lastRoundDouble && fp.round >= fp.totalRounds
          ? s("Letzte fünf Runden: Ruhm auf Feldern zählen doppelt.")
          : fp.lastRoundDouble
            ? s("Die letzten fünf Runden verdoppeln Ruhm auf Feldern.")
            : s("Wer führt, trägt die Laterne. Verfolger bekommen bei 1 oder 2 Aufwind.")}
      </p>
      {fp.drinks ? (
        <p className="gamepad__hint">{s("Trinkspiel ist freiwillig. Wasser zählt immer, niemand fällt raus.")}</p>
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
