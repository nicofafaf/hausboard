"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FamilyMinigamePhoneTask, FamilyMinigameSluicePhone } from "@/lib/familieparty/minigames/types";
import styles from "./SchleusePad.module.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/** Kurze, klare Rückmeldung; Vibration ist Zusatz, nie die einzige Information. */
function buzz(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Gerät ohne Vibrationsmotor.
  }
}

export default function SchleusePad({
  task,
  code,
  onLocal,
}: {
  task: FamilyMinigamePhoneTask;
  code: string;
  onLocal?: (sluice: FamilyMinigameSluicePhone) => void;
}) {
  const s = sFuer(useSprache());
  const server = task.sluice ?? null;
  const [local, setLocal] = useState<FamilyMinigameSluicePhone | null>(server);
  const [held, setHeld] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heldRef = useRef(false);
  const pressStartRef = useRef(0);
  const lastBumpRef = useRef(0);
  const nearRef = useRef(false);

  useEffect(() => {
    if (server) setLocal(server);
  }, [server]);

  useEffect(() => {
    setHeld(false);
    heldRef.current = false;
    setError(null);
  }, [task.gameId, task.phase]);

  const state = local ?? server;

  const send = useCallback(
    async (action: "hold" | "release") => {
      try {
        const response = await fetch(`/api/spiele/${code}/schleuse`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action }),
          keepalive: true,
        });
        if (!response.ok) throw new Error("Netz");
        const data = (await response.json()) as { sluice?: FamilyMinigameSluicePhone | null };
        if (data.sluice) {
          setLocal(data.sluice);
          onLocal?.(data.sluice);
        }
        setError(null);
      } catch {
        setError("Der Server hat den Druck nicht bekommen. Nochmal drücken.");
        setHeld(false);
        heldRef.current = false;
      }
    },
    [code, onLocal],
  );

  const press = useCallback(() => {
    if (heldRef.current || task.disabled || !state || state.spilled) return;
    heldRef.current = true;
    setHeld(true);
    pressStartRef.current = performance.now();
    lastBumpRef.current = state.fill;
    nearRef.current = state.deviation <= 2;
    buzz(18);
    void send("hold");
  }, [send, state, task.disabled]);

  const release = useCallback(() => {
    if (!heldRef.current) return;
    heldRef.current = false;
    setHeld(false);
    const seconds = (performance.now() - pressStartRef.current) / 1000;
    buzz(seconds < 0.15 ? 8 : 12);
    void send("release");
  }, [send]);

  useEffect(() => {
    return () => {
      if (heldRef.current) {
        heldRef.current = false;
        void fetch(`/api/spiele/${code}/schleuse`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "release" }),
          keepalive: true,
        }).catch(() => undefined);
      }
    };
  }, [code]);

  // Eigener Pegel, zwischen zwei Serverständen weich weitergeführt.
  const [display, setDisplay] = useState(server?.fill ?? 0);
  useEffect(() => {
    if (!state) return;
    const baseFill = state.fill;
    const baseAt = state.at;
    const rate = state.rate;
    const flows = held || state.holding;
    let frame = 0;
    const tick = () => {
      const live = flows
        ? Math.min(state.scale, baseFill + (rate * Math.max(0, Date.now() - baseAt)) / 1000)
        : baseFill;
      setDisplay(live);
      const deviation = Math.abs(live - state.mark);
      if (deviation <= 2 && !nearRef.current) {
        nearRef.current = true;
        buzz([14, 60, 14]);
      }
      if (live - lastBumpRef.current >= 10) {
        lastBumpRef.current = live;
        buzz(10);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [state, held]);

  useEffect(() => {
    if (state?.spilled) buzz([60, 60, 180]);
  }, [state?.spilled]);

  if (!state) {
    return (
      <section className={styles.pad} aria-label={s("Schleuse")}>
        <p className={styles.status}>{s("Deine Kammer wird geladen …")}</p>
      </section>
    );
  }

  const percent = Math.min(100, (display / state.scale) * 100);
  const deviation = Math.round(Math.abs(display - state.mark) * 10) / 10;
  const seconds = Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
  const active = held || state.holding;
  const message = state.spilled
    ? s("Deine Kammer ist übergelaufen. Das Wasser steht.")
    : task.disabled && task.phase !== "task"
      ? s(task.status)
      : active
        ? display < state.mark
          ? s("Noch {n} cm bis zur Marke.", { n: Math.round(state.mark - display) })
          : s("Über der Marke. Jetzt loslassen.")
        : display === 0
          ? s("Drücke und halte den Knopf.")
          : s("{n} cm daneben. Nochmal dosieren.", { n: deviation });

  return (
    <section className={styles.pad} aria-label={s("Schleusen-Wärter: dein Schieber")}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>{s(task.phase === "countdown" ? "Gleich" : "Deine Kammer")}</p>
          <h2 className={styles.title}>{s("Schleusen-Wärter")}</h2>
        </div>
        <span className={styles.clock} aria-label={s("Noch {n} Sekunden", { n: seconds })}>
          0:{String(seconds).padStart(2, "0")}
        </span>
      </header>

      <div
        className={styles.gauge}
        role="meter"
        aria-label={s("Dein Pegel")}
        aria-valuemin={0}
        aria-valuemax={state.scale}
        aria-valuenow={Math.round(display)}
        aria-valuetext={s("{a} von {b} Zentimetern", { a: Math.round(display), b: state.mark })}
        style={{ "--fill": `${percent}%`, "--mark": `${state.markPercent}%` } as React.CSSProperties}
      >
        <div className={styles.gaugeWater} />
        <div className={styles.gaugeMark}>
          <span>{s("Marke {n}", { n: state.mark })}</span>
        </div>
      </div>

      <div className={styles.readout}>
        <p className={styles.fill}>
          <strong>{Math.round(display)}</strong>
          <span>cm</span>
        </p>
        <p className={`${styles.mark}${deviation <= 2 ? ` ${styles.near}` : ""}`}>
          {deviation <= 2 ? s("an der Marke") : s("{n} cm daneben", { n: deviation })}
        </p>
      </div>

      <p className={styles.status} role="status" aria-live="polite">
        <span className={state.spilled ? styles.spilled : undefined}>{message}</span>
      </p>

      <div className={styles.buttonWrap}>
        <button
          type="button"
          className={`${styles.hold}${active ? ` ${styles.isHeld}` : ""}`}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture?.(event.pointerId);
            press();
          }}
          onPointerUp={(event) => {
            event.preventDefault();
            release();
          }}
          onPointerCancel={release}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse" && event.buttons === 0) release();
          }}
          onKeyDown={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            press();
          }}
          onKeyUp={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            release();
          }}
          onContextMenu={(event) => event.preventDefault()}
          disabled={task.disabled || state.spilled}
          aria-pressed={active}
        >
          {s(state.spilled ? "Kammer voll" : active ? "Wasser läuft" : "Halten")}
          <small>{s(active ? "Loslassen stoppt" : "Daumen drauf")}</small>
        </button>
        {error ? <p className={styles.error} role="alert">{s(error)}</p> : null}
        <p className={styles.holdHint}>{s("Ziel: Marke {n} cm. Vibration zeigt Annäherung und Überlauf.", { n: state.mark })}</p>
      </div>
    </section>
  );
}
