"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicMinigameState } from "@/lib/games/engine";

/** Controller zu einem Minispiel: ein großer Knopf, klare Ansage. */
export default function RallyeMinigamePad({
  code,
  minigame,
  meId,
}: {
  code: string;
  minigame: PublicMinigameState;
  meId: string;
}) {
  const [mine, setMine] = useState<{ score: number; label: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [tiltOn, setTiltOn] = useState(false);
  const throttled = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const self = minigame.players.find((row) => row.playerId === meId);

  const send = async (kind: "tap" | "left" | "right" | "tilt", value?: number) => {
    const at = performance.now();
    if (kind !== "tap" && at - throttled.current < 70) return;
    throttled.current = at;
    try {
      const response = await fetch(`/api/spiele/${code}/minigame`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, value }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { score: number; label: string };
      setMine({ score: data.score, label: data.label });
    } catch {
      // Netz weg – der nächste Tipp versucht es erneut.
    }
  };

  useEffect(() => {
    if (!tiltOn || minigame.id !== "wippe") return;
    const handler = (event: DeviceMotionEvent) => {
      const tilt = event.accelerationIncludingGravity?.x ?? 0;
      const value = Math.max(-1, Math.min(1, tilt / 6));
      if (Math.abs(value) > 0.25) void send("tilt", value);
    };
    window.addEventListener("devicemotion", handler);
    return () => window.removeEventListener("devicemotion", handler);
    // send ist stabil genug für diese Lebensdauer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiltOn, minigame.id]);

  const seconds =
    minigame.phase === "minispiel_ankuendigung"
      ? Math.max(1, Math.ceil((minigame.startsAt - now) / 1000))
      : Math.max(0, Math.ceil((minigame.endsAt - now) / 1000));

  if (minigame.phase === "minispiel_ergebnis" && minigame.result) {
    const index = minigame.result.rows.findIndex((row) => row.playerId === meId);
    const row = minigame.result.rows[index];
    const place =
      index === 0
        ? "Platz 1"
        : row && row.score === minigame.result.rows[0].score
          ? "Platz 1 (gleichauf)"
          : index === 1
            ? "Platz 2"
            : `Platz ${index + 1}`;
    return (
      <div className="rallye-miniPad">
        <p className="rallye-miniPad__eyebrow">Ergebnis · {minigame.title}</p>
        <p className="rallye-miniPad__status">
          {row ? `${place} · ${row.label}` : "Nicht mitgespielt"}
        </p>
        <p className="rallye-miniPad__hint">
          {index === 0 || (row && row.score === minigame.result.rows[0].score)
            ? "Zwei Rallyepunkte für dich."
            : index === 1
              ? "Ein Rallyepunkt für dich."
              : "Keine Punkte diesmal."}
        </p>
        <p className="rallye-miniPad__hint">Gleich geht es auf dem Brett weiter.</p>
      </div>
    );
  }

  if (minigame.phase === "minispiel_ankuendigung") {
    return (
      <div className="rallye-miniPad">
        <p className="rallye-miniPad__eyebrow">Gleich: {minigame.title}</p>
        <p className="rallye-miniPad__status">{minigame.auftrag}</p>
        <p className="rallye-miniPad__countdown" role="status">
          {seconds}
          <span> Sekunden</span>
        </p>
        <p className="rallye-miniPad__hint">Leg das Handy bereit – gleich geht es los.</p>
      </div>
    );
  }

  return (
    <div className="rallye-miniPad">
      <p className="rallye-miniPad__eyebrow">{minigame.title}</p>
      <p className="rallye-miniPad__status" role="status">
        {seconds} Sekunden · {mine?.label ?? self?.label ?? "0"}
      </p>
      <p className="rallye-miniPad__auftrag">{minigame.auftrag}</p>

      {minigame.id === "schnelltippen" ? (
        <button
          type="button"
          className="rallye-miniPad__tap"
          onClick={() => void send("tap")}
          aria-label="Tippen: zählt einen Tipper"
        >
          <span className="rallye-miniPad__tap-number">{mine?.score ?? self?.score ?? 0}</span>
          <span className="rallye-miniPad__tap-label">Tippen</span>
        </button>
      ) : (
        <>
          <div className="rallye-miniPad__split">
            <button
              type="button"
              className="rallye-miniPad__nudge"
              onClick={() => void send("left")}
              aria-label="Nach links tippen: Wippe nach links drücken"
            >
              Links
            </button>
            <button
              type="button"
              className="rallye-miniPad__nudge"
              onClick={() => void send("right")}
              aria-label="Nach rechts tippen: Wippe nach rechts drücken"
            >
              Rechts
            </button>
          </div>
          {typeof window !== "undefined" && "DeviceMotionEvent" in window ? (
            <button
              type="button"
              className="btn btn--quiet rallye-miniPad__tilt"
              onClick={() => setTiltOn((current) => !current)}
              aria-pressed={tiltOn}
            >
              {tiltOn ? "Neigen aus" : "Neigen zusätzlich erlauben"}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
