"use client";

import { useEffect, useRef, useState } from "react";
import type { MinigameResultRow } from "@/lib/games/rallye/minigames/framework";
import type { PublicMinigameState } from "@/lib/games/engine";

type SendKind = "tap" | "left" | "right" | "tilt" | "stop" | "schaetzung" | "farbe";

function platzUndPunkte(rows: MinigameResultRow[], meId: string): { place: string; points: number } {
  const index = rows.findIndex((row) => row.playerId === meId);
  const row = rows[index];
  if (!row) return { place: "Nicht mitgespielt", points: 0 };
  const valids = rows.filter((entry) => entry.valid !== false);
  const top = valids[0]?.score;
  const second = valids.find((entry) => entry.score !== top)?.score;
  if (row.valid === false) return { place: "Ohne Eingabe", points: 0 };
  if (row.score === top) return { place: "Platz 1", points: 2 };
  if (second !== undefined && row.score === second) return { place: "Platz 2", points: 1 };
  return { place: `Platz ${index + 1}`, points: 0 };
}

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
  const [zahl, setZahl] = useState("");
  const throttled = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const self = minigame.players.find((row) => row.playerId === meId);

  const send = async (kind: SendKind, value?: number) => {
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
    const { place, points } = platzUndPunkte(minigame.result.rows, meId);
    const row = minigame.result.rows.find((entry) => entry.playerId === meId);
    return (
      <div className="rallye-miniPad">
        <p className="rallye-miniPad__eyebrow">Ergebnis · {minigame.title}</p>
        <p className="rallye-miniPad__status">
          {row ? `${place} · ${row.label}` : "Nicht mitgespielt"}
        </p>
        {minigame.result.loesung ? (
          <p className="rallye-miniPad__auftrag">Antwort: {minigame.result.loesung}</p>
        ) : null}
        <p className="rallye-miniPad__hint">
          {points === 2
            ? "Zwei Punkte für dich."
            : points === 1
              ? "Ein Punkt für dich."
              : "Keine Punkte diesmal."}
        </p>
        <p className="rallye-miniPad__hint">Gleich geht es weiter.</p>
      </div>
    );
  }

  if (minigame.phase === "minispiel_ankuendigung") {
    return (
      <div className="rallye-miniPad">
        <p className="rallye-miniPad__eyebrow">Gleich: {minigame.title}</p>
        <p className="rallye-miniPad__status">{minigame.auftrag}</p>
        {minigame.detail ? <p className="rallye-miniPad__auftrag">{minigame.detail}</p> : null}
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
      ) : null}

      {minigame.id === "wippe" ? (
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
      ) : null}

      {minigame.id === "zeiger" ? (
        <>
          <button
            type="button"
            className={
              self?.stopped ? "rallye-miniPad__stop is-done" : "rallye-miniPad__stop"
            }
            onClick={() => void send("stop")}
            disabled={self?.stopped === true}
            aria-label="Zeiger stoppen"
          >
            <span className="rallye-miniPad__stop-word">{self?.stopped ? "Gestoppt" : "Stopp"}</span>
            <span className="rallye-miniPad__stop-label">
              {self?.stopped ? self.label : "genau in der Mitte"}
            </span>
          </button>
          <p className="rallye-miniPad__hint">
            {self?.stopped ? "Ein Tipp zählt – warte auf die anderen." : "Einmal tippen, dann steht dein Zeiger."}
          </p>
        </>
      ) : null}

      {minigame.id === "schaetzung" ? (
        <>
          <p className="rallye-miniPad__frage">{minigame.detail ?? ""}</p>
          <form
            className="rallye-miniPad__zahlform"
            onSubmit={(event) => {
              event.preventDefault();
              const value = Number(zahl.replace(",", "."));
              if (!Number.isFinite(value)) return;
              void send("schaetzung", value);
            }}
          >
            <input
              name="zahl"
              inputMode="decimal"
              value={zahl}
              onChange={(event) => setZahl(event.target.value)}
              placeholder="Deine Zahl"
              aria-label="Deine Schätzung"
              autoComplete="off"
            />
            <button type="submit" className="btn gamepad__primary">
              Tippen
            </button>
          </form>
          <p className="rallye-miniPad__hint">
            {self?.done ? `Dein Tipp: ${self.label}` : "Eine Zahl reicht. Später tippen ändert sie."}
          </p>
        </>
      ) : null}

      {minigame.id === "farbfolge" ? (
        <>
          <div className="rallye-miniPad__farben" role="group" aria-label="Farben nachtippen">
            {[0, 1, 2, 3].map((farbe) => (
              <button
                key={farbe}
                type="button"
                className={`rallye-miniPad__farbe farbfolge__chip--${farbe}`}
                onClick={() => void send("farbe", farbe)}
                aria-label={`Farbe ${farbe + 1}`}
              />
            ))}
          </div>
          <p className="rallye-miniPad__hint">
            {self?.label ? `Dein Stand: ${self.label}` : "Tippe die Farben in der Reihenfolge am TV."}
          </p>
        </>
      ) : null}
    </div>
  );
}
