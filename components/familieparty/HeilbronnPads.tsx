"use client";

import { useEffect, useRef, useState } from "react";
import type { FamilyMinigameInput, FamilyMinigamePhoneTask } from "@/lib/familieparty/minigames/types";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * Steuerung für Boot-Parcours und Labor-Mix. Beide Teile sind auch ohne
 * Bewegungssensor und ohne Farbe bedienbar: zwei große Tasten, zwei Schieber
 * mit Zahlen, und die Tastatur schickt dieselben Eingaben.
 */
export function SteerPad({
  task,
  onSend,
}: {
  task: FamilyMinigamePhoneTask;
  onSend: (input: FamilyMinigameInput) => void;
}) {
  const s = sFuer(useSprache());
  const armed = useRef(true);
  const last = useRef(0);
  const [tilt, setTilt] = useState("Tippen oder Handy neigen");
  const [permission, setPermission] = useState<"unknown" | "granted" | "denied">("unknown");

  const send = (direction: "left" | "right") => {
    if (task.disabled) return;
    setTilt(s(direction === "left" ? "Links gewählt" : "Rechts gewählt"));
    onSend({ kind: direction });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        send("left");
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        send("right");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!window.DeviceOrientationEvent) return;
    const handler = (event: DeviceOrientationEvent) => {
      const gamma = event.gamma ?? 0;
      if (Math.abs(gamma) < 8) {
        armed.current = true;
        return;
      }
      if (!armed.current || Math.abs(gamma) < 14) return;
      const now = Date.now();
      if (now - last.current < 220) return;
      last.current = now;
      armed.current = false;
      send(gamma < 0 ? "left" : "right");
    };
    window.addEventListener("deviceorientation", handler);
    return () => window.removeEventListener("deviceorientation", handler);
  });

  const askPermission = async () => {
    const ctor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (!ctor.requestPermission) {
      setPermission("granted");
      return;
    }
    try {
      setPermission(await ctor.requestPermission());
    } catch {
      setPermission("denied");
    }
  };

  return (
    <div className="fp-pad__task hb-pad">
      <p className="fp-pad__status" role="status" aria-live="polite">{task.detail}</p>
      <p className="fp-pad__status">{task.status}</p>
      <div className="hb-pad__steer">
        <PrimaerKnopf type="button" className="hb-pad__steerbtn" disabled={task.disabled} onClick={() => send("left")}>
          <Icon name="chevron-left" size={20} /> {s("LINKS")}
        </PrimaerKnopf>
        <PrimaerKnopf type="button" className="hb-pad__steerbtn" disabled={task.disabled} onClick={() => send("right")}>
          {s("RECHTS")} <Icon name="chevron-right" size={20} />
        </PrimaerKnopf>
      </div>
      <p className="gamepad__hint">{s(tilt)}</p>
      {permission === "unknown" && typeof window !== "undefined" && "DeviceOrientationEvent" in window ? (
        <SekundaerKnopf type="button"  onClick={askPermission}>
          {s("Neigen erlauben")}
        </SekundaerKnopf>
      ) : null}
    </div>
  );
}

export function MixPad({
  task,
  onSend,
}: {
  task: FamilyMinigamePhoneTask;
  onSend: (input: FamilyMinigameInput) => void;
}) {
  const s = sFuer(useSprache());
  const target = task.mixTarget ?? { a: 5, b: 5, color: "#9aa3ad" };
  const [a, setA] = useState(5);
  const [b, setB] = useState(5);

  useEffect(() => {
    setA(5);
    setB(5);
  }, [task.gameId, task.detail]);

  return (
    <div className="fp-pad__task hb-pad">
      <p className="fp-pad__status">{task.detail}</p>
      <div className="hb-pad__target">
        <span className="hb-pad__swatch" style={{ background: target.color }} aria-hidden />
        <span>
          {s("Ziel: Gelb {a} · Blau {b}", { a: target.a, b: target.b })}
        </span>
      </div>
      <label className="hb-pad__slider">
        <span>{s("Gelb")} <b>{a}</b></span>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={a}
          disabled={task.disabled}
          onChange={(event) => setA(Number(event.target.value))}
          aria-label={s("Gelb")}
        />
      </label>
      <label className="hb-pad__slider">
        <span>{s("Blau")} <b>{b}</b></span>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={b}
          disabled={task.disabled}
          onChange={(event) => setB(Number(event.target.value))}
          aria-label={s("Blau")}
        />
      </label>
      <PrimaerKnopf
        type="button"
        className="fp-pad__bigtap"
        disabled={task.disabled}
        onClick={() => onSend({ kind: "mix", value: a, index: b })}
      >
        {s("MISCHEN")}
      </PrimaerKnopf>
      <p className="gamepad__hint">{task.status}</p>
    </div>
  );
}
