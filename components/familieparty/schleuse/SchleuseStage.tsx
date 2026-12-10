"use client";

import { useEffect, useRef, useState } from "react";
import type {
  FamilyMinigamePhase,
  FamilyMinigameSluiceView,
} from "@/lib/familieparty/minigames/types";
import { familiepartyPracticeAction } from "@/lib/gameActions";
import styles from "./SchleuseStage.module.css";

/** Ein ruhiger Wasserklang und ein Messing-Akkord am Ende; alles abschaltbar. */
function useSluiceSound(enabled: boolean, running: boolean, finished: boolean) {
  const contextRef = useRef<AudioContext | null>(null);
  const humRef = useRef<{ gain: GainNode; noise: AudioBufferSourceNode } | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const context = contextRef.current ?? new Ctor();
    contextRef.current = context;
    void context.resume();

    if (running && !humRef.current) {
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let index = 0; index < length; index += 1) {
        last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
        data[index] = last;
      }
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;
      const gain = context.createGain();
      gain.gain.value = 0;
      noise.connect(filter).connect(gain).connect(context.destination);
      noise.start();
      gain.gain.linearRampToValueAtTime(0.22, context.currentTime + 0.8);
      humRef.current = { gain, noise };
    }

    if (!running && humRef.current) {
      const hum = humRef.current;
      humRef.current = null;
      hum.gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.5);
      window.setTimeout(() => {
        try {
          hum.noise.stop();
        } catch {
          // Schon gestoppt.
        }
      }, 600);
    }

    if (finished && !running) {
      const now = context.currentTime;
      [392, 494, 587].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, now + index * 0.16);
        gain.gain.linearRampToValueAtTime(0.16, now + index * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.16 + 1.1);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(now + index * 0.16);
        oscillator.stop(now + index * 0.16 + 1.2);
      });
    }
  }, [enabled, running, finished]);

  useEffect(() => {
    return () => {
      humRef.current?.noise.stop();
      humRef.current = null;
      contextRef.current?.close().catch(() => undefined);
      contextRef.current = null;
    };
  }, []);
}

export default function SchleuseStage({
  view,
  phase,
  countdown,
  inPractice,
  code,
}: {
  view: FamilyMinigameSluiceView;
  phase: FamilyMinigamePhase;
  countdown: number | null;
  inPractice: boolean;
  code: string;
}) {
  const [clock, setClock] = useState(view.at);
  const [sound, setSound] = useState(false);
  const skewRef = useRef(0);
  const chamberRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    skewRef.current = view.at - Date.now();
  }, [view.at]);

  useEffect(() => {
    if (phase !== "task") return;
    let frame = 0;
    const tick = () => {
      setClock(Date.now() + skewRef.current);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  const running = phase === "task" && view.chambers.some((chamber) => chamber.holding);
  useSluiceSound(sound, running, phase === "result");

  const secondsLeft = Math.max(0, Math.ceil((view.endsAt - clock) / 1000));
  const urgent = secondsLeft <= 8 && phase === "task";
  const total = Math.max(1, view.endsAt - (view.endsAt - 45_000));
  const timePercent = Math.max(0, Math.min(100, (secondsLeft / 45) * 100));
  const leaderId = view.chambers.find((chamber) => chamber.playerId === view.leaderId)?.playerId ?? null;
  const ordered = phase === "result"
    ? [...view.chambers].sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9))
    : view.chambers;

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = chamberRefs.current.findIndex((node) => node === document.activeElement);
    if (index === -1) return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + ordered.length) % ordered.length;
    chamberRefs.current[next]?.focus();
  };

  return (
    <section
      className={styles.scene}
      aria-label="Schleuse Horkheim: vier Kammern, eine Marke"
      onKeyDown={onKeyDown}
    >
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>FamilieParty · Schleuse Horkheim</p>
          <h2 className={styles.title}>Schleusen-Wärter</h2>
        </div>
        <div className={styles.clockBox}>
          <span className={styles.clockLabel}>{phase === "result" ? "Auswertung" : "Wasserzeit"}</span>
          <span className={`${styles.clock}${urgent ? ` ${styles.isUrgent}` : ""}`} aria-live="off">
            {phase === "result" ? "0:00" : `0:${String(secondsLeft).padStart(2, "0")}`}
          </span>
        </div>
      </header>

      <div>
        <div
          className={styles.bar}
          role="progressbar"
          aria-label="Restzeit"
          aria-valuemin={0}
          aria-valuemax={45}
          aria-valuenow={phase === "result" ? 0 : secondsLeft}
        >
          <span className={styles.barFill} style={{ width: `${phase === "result" ? 0 : timePercent}%` }} />
          <span className={styles.barMark} aria-hidden="true" />
        </div>
        <div className={styles.intro} style={{ marginTop: 10 }}>
          <p className={styles.instruction}>
            {phase === "result"
              ? "Die Tore sind offen. Wer am nächsten an der Marke steht, gewinnt."
              : "Halten füllt. Loslassen stoppt. Bleib an der Marke."}
          </p>
          {inPractice ? (
            <p className={styles.practiceChip} role="status">
              Proberunde – zählt nicht
            </p>
          ) : null}
          <p className={styles.detail}>
            Marke {view.mark} cm · Skala {view.scale} cm · {total > 0 ? "45 Sekunden" : ""}
          </p>
        </div>
      </div>

      <ol className={styles.chambers} aria-label="Kammern">
        {ordered.map((chamber, index) => {
          const live = phase === "task" && chamber.holding
            ? Math.min(view.scale, chamber.fill + (chamber.rate * Math.max(0, clock - chamber.at)) / 1000)
            : chamber.fill;
          const livePercent = Math.min(100, (live / view.scale) * 100);
          const difference = Math.round((chamber.fill - view.mark) * 10) / 10;
          const isLast = chamber.rank === view.chambers.length && view.chambers.length > 1;
          const classes = [
            styles.chamber,
            chamber.tone === "flowing" ? styles.isFlowing : "",
            chamber.tone === "close" ? styles.isClose : "",
            chamber.tone === "spilled" ? styles.isSpilled : "",
            chamber.tone === "win" ? styles.isWinner : "",
            phase === "result" ? styles.isResult : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li
              key={chamber.playerId}
              ref={(node) => {
                chamberRefs.current[index] = node;
              }}
              className={classes}
              tabIndex={0}
              aria-label={`${chamber.name}: ${Math.round(live)} von ${view.scale} Zentimetern, Marke ${view.mark}, ${chamber.status}`}
            >
              <div className={styles.cardHead}>
                <h3 className={styles.name}>{chamber.name}</h3>
                {phase === "result" && chamber.rank === 1 ? (
                  <span className={styles.crown}>Sieger</span>
                ) : chamber.playerId === leaderId && phase === "task" ? (
                  <span className={styles.crown}>vorn</span>
                ) : null}
              </div>

              <div>
                <p className={styles.value}>
                  <strong>{Math.round(live)}</strong>
                  <span>cm</span>
                </p>
                <p className={styles.markChip}>
                  <em>Marke</em>
                  <span>{view.mark} cm</span>
                </p>
              </div>

              <div
                className={styles.tube}
                style={
                  {
                    "--fill": `${livePercent}%`,
                    "--mark": `${chamber.markPercent}%`,
                  } as React.CSSProperties
                }
                role="img"
                aria-label={`${Math.round(livePercent)} Prozent der Skala gefüllt`}
              >
                <div className={styles.water} />
                <div className={styles.markLine} aria-hidden="true" />
                <div className={styles.ticks} aria-hidden="true">
                  {[20, 40, 60, 80, 100].map((tick) => (
                    <span key={tick} className={styles.tick} style={{ bottom: `${(tick / view.scale) * 100}%` }}>
                      {tick}
                    </span>
                  ))}
                </div>
                <div className={styles.gateLight} aria-hidden="true" />
                <div className={styles.gate} aria-hidden="true">
                  <span className={styles.gateLeaf} />
                  <span className={styles.gateLeaf} />
                </div>
              </div>

              <p className={styles.status}>
                <span className={styles.dot} aria-hidden="true" />
                <span className={chamber.tone === "spilled" ? styles.spillNote : undefined}>
                  {phase === "result"
                    ? `${chamber.deviation} cm Abweichung · ${difference > 0 ? "über" : difference < 0 ? "unter" : "genau"} der Marke`
                    : chamber.status}
                </span>
              </p>

              {phase === "result" && chamber.rank !== null ? (
                <p className={`${styles.plaque}${isLast ? ` ${styles.isConsolation}` : ""}`}>
                  <span>{chamber.rank}. Platz</span>
                  <strong>{isLast ? "Trostpunkte +2" : `+${chamber.award ?? 2} Punkte`}</strong>
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      <footer className={styles.foot}>
        <div>
          {phase === "result" && view.solution ? (
            <p className={styles.solution}>{view.solution}</p>
          ) : (
            <p className={styles.hint}>
              {inPractice
                ? "Proberunde: keine Taler, kein Rekord, kein Einfluss auf das Spiel."
                : "Der Letzte bekommt Trostpunkte. Jede Kammer nennt ihren Stand in Zentimetern."}
            </p>
          )}
        </div>
        <div className={styles.tools}>
          <button
            type="button"
            className={styles.toolButton}
            aria-pressed={sound}
            onClick={() => setSound((value) => !value)}
          >
            {sound ? "Ton aus" : "Ton an"}
          </button>
          {inPractice && phase !== "result" ? (
            <form action={familiepartyPracticeAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="action" value="ueberspringen" />
              <button type="submit" className={styles.toolButton}>
                Übung überspringen
              </button>
            </form>
          ) : null}
        </div>
      </footer>

      {countdown !== null && phase === "countdown" ? (
        <div className={styles.countdown} role="status" aria-live="assertive">
          <div className={styles.countdownInner}>
            <span className={styles.countdownNumber}>{Math.max(1, Math.ceil(countdown))}</span>
            <p className={styles.countdownText}>Schieber auf</p>
            <p className={styles.countdownHint}>Drei Sekunden. Dann läuft das Wasser.</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
