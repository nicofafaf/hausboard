"use client";

import { useCallback, useEffect, useState } from "react";
import { FAMILY_MINIGAME_ACTIVE_IDS, familyMinigameDescription, familyMinigameTitle } from "@/lib/familieparty/minigames/framework";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";
import type { SofortPublic } from "@/lib/familieparty/sofort-types";
import HeilbronnStage from "../HeilbronnStage";
import PhotoFrame from "../PhotoFrame";
import { Z01Laden } from "../zustand/Z01Laden";
import { Z07Schluessel } from "../zustand/Z07Schluessel";
import { Z10SpielErklaerung } from "../zustand/Z10SpielErklaerung";
import styles from "./Sofort.module.css";

type Choice = { code: string; token: string };

// Karte 06 braucht eine Sortier-Steuerung; die kommt nicht in die kurze
// Sofortauswahl, bleibt aber in der Partie voll spielbar.
const SOFORT_GAMES = FAMILY_MINIGAME_ACTIVE_IDS.filter(
  (id) => id !== "karte-06-rathaus-sortieren",
);

export default function SofortTv() {
  const [room, setRoom] = useState<SofortPublic | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zeigeErklaerung, setZeigeErklaerung] = useState(false);

  const load = useCallback(async (code: string) => {
    const response = await fetch(`/api/familieparty/sofort/${code}?view=tv`, { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as SofortPublic;
    setRoom(data);
  }, []);

  useEffect(() => {
    if (!choice) return;
    void load(choice.code);
    const timer = window.setInterval(() => void load(choice.code), 600);
    return () => window.clearInterval(timer);
  }, [choice, load]);

  const countdownKey = room?.status === "countdown" ? `${room.code}:${room.gameId}:${room.countdownEndsAt ?? 0}` : null;
  useEffect(() => {
    if (countdownKey) setZeigeErklaerung(true);
  }, [countdownKey]);

  const open = async (gameId: FamilyMinigameId) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/familieparty/sofort", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "open", gameId }),
      });
      const data = (await response.json()) as { ok: boolean; code?: string; token?: string; error?: string };
      if (!data.ok || !data.code || !data.token) {
        setError(data.error ?? "Der Raum lässt sich nicht öffnen.");
        return;
      }
      setChoice({ code: data.code, token: data.token });
    } catch {
      setError("Der Raum lässt sich nicht öffnen.");
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!choice) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/familieparty/sofort", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "start", code: choice.code, token: choice.token }),
      });
      const data = (await response.json()) as { ok: boolean; error?: string };
      if (!data.ok) setError(data.error ?? "Der Start geht noch nicht.");
      await load(choice.code);
    } catch {
      setError("Der Start geht noch nicht.");
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    setChoice(null);
    setRoom(null);
    setError(null);
  };

  if (choice && !room) {
    return (
      <main className={styles.tv}>
        <Z01Laden fortschritt={40} text="Der Raum wird geöffnet." titel="Sofortspiel" />
      </main>
    );
  }

  if (!choice || !room) {
    return (
      <main className={styles.tv}>
        <div className={styles.tvInner}>
          <header className={styles.tvHead}>
            <div>
              <p className={styles.kicker}>FamilieParty · ohne Partie</p>
              <h1>Sofortspiel</h1>
              <p className={styles.lead}>Ein Spiel, ein Durchgang, ein Sieger. Kein Brett, keine Taler.</p>
            </div>
          </header>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <div className={styles.gameGrid} aria-label="Spiel wählen">
            {SOFORT_GAMES.map((id) => (
              <button
                key={id}
                type="button"
                className={styles.gameButton}
                onClick={() => void open(id)}
                disabled={busy}
              >
                <strong>{familyMinigameTitle(id)}</strong>
                <span>{familyMinigameDescription(id)}</span>
              </button>
            ))}
          </div>
          <p className={styles.footnote}>
            Am Handy <strong>{`${"Code am TV"}`}</strong> eingeben. Zurück geht es jederzeit.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.tv}>
      <div className={styles.tvInner}>
        <header className={styles.tvHead}>
          <div>
            <p className={styles.kicker}>Sofortspiel · ein Durchgang</p>
            <h1>{room.title}</h1>
          </div>
          <button type="button" className={styles.quiet} onClick={back}>
            ← Zurück
          </button>
        </header>

        {error ? <p className={styles.error} role="alert">{error}</p> : null}

        {room.status === "lobby" ? (
          <section className={styles.lobby} aria-label="Beitritt">
            <div className={styles.codeBox}>
              <p>Mitspielen</p>
              <strong>{room.code}</strong>
              <small>/familieparty/spiel/sofort/{room.code}</small>
            </div>
            <div className={styles.lobbySide}>
              <h2>Wer ist dabei?</h2>
              <ul className={styles.players}>
                {room.players.map((player) => (
                  <li key={player.id}>{player.name}</li>
                ))}
                {room.players.length === 0 ? <li className={styles.muted}>Noch niemand.</li> : null}
              </ul>
              <p className={styles.hint}>Mindestens zwei Handys. Kein Konto nötig, wenn du eingeloggt bist.</p>
              <button
                type="button"
                className={styles.primary}
                onClick={() => void start()}
                disabled={busy || room.players.length < 2}
              >
                {room.players.length < 2 ? "Warte auf die zweite Person" : "Durchgang starten"}
              </button>
            </div>
          </section>
        ) : null}

        {room.status !== "lobby" ? (
          <SofortTvStage
            room={room}
            zeigeErklaerung={zeigeErklaerung}
            onErklaerungEnde={() => setZeigeErklaerung(false)}
          />
        ) : null}

        {room.status === "result" ? (
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={back}>
              Zurück zur Auswahl
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function SofortTvStage({
  room,
  zeigeErklaerung,
  onErklaerungEnde,
}: {
  room: SofortPublic;
  zeigeErklaerung: boolean;
  onErklaerungEnde: () => void;
}) {
  const tv = room.tv;
  const countdown =
    room.status === "countdown" && room.countdownEndsAt
      ? Math.max(1, Math.ceil((room.countdownEndsAt - Date.now()) / 1000))
      : null;
  return (
    <section className={styles.stage} aria-live="polite">
      {countdown && zeigeErklaerung ? (
        <div className="fp-z-overlay fp-z-overlay--fest">
          <Z10SpielErklaerung
            gameId={String(room.gameId)}
            titel={room.title}
            aktiv
            dauerMs={2000}
            onEnde={onErklaerungEnde}
          />
        </div>
      ) : null}
      {countdown && (room.gameId.includes("schluessel") || room.title.includes("Schlüssel")) ? (
        <div className="fp-z-overlay fp-z-overlay--schluessel">
          <Z07Schluessel variante="golden" menge={1} />
        </div>
      ) : null}
      <div className={styles.stageHead}>
        <p>{room.status === "result" ? "Ergebnis" : countdown ? "Gleich geht es los" : "Aufgabe"}</p>
        <span>
          {room.status === "result"
            ? "Sieger"
            : countdown
              ? `Start in ${countdown}`
              : room.endsAt
                ? `Noch ${Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000))} s`
                : ""}
        </span>
      </div>

      {countdown ? <p className={styles.countdown}>{countdown}</p> : null}

      {tv?.scene && room.status !== "result" && !countdown ? <HeilbronnStage view={tv} /> : null}

      {tv && !tv.scene && room.status !== "result" && !countdown ? (
        <>
          <p className={styles.stageInstruction}>{tv.instruction}</p>
          {tv.detail ? <p className={styles.stageDetail}>{tv.detail}</p> : null}
          {tv.image ? (
            <figure className={`${styles.photo} fp-game__photo${tv.image.motif ? " fp-game__photo--motif" : ""}`}>
              <PhotoFrame image={tv.image} variant="tv" />
              <figcaption>{tv.image.credit}</figcaption>
            </figure>
          ) : null}
          {tv.cells.length > 0 ? (
            <ol
              className={styles.cells}
              style={{ gridTemplateColumns: `repeat(${Math.min(6, Math.max(1, tv.columns))}, minmax(0, 1fr))` }}
            >
              {tv.cells.map((cell, index) => (
                <li key={`${cell.label}-${index}`} className={`${styles.cell} ${styles[`cell_${cell.tone ?? "idle"}`] ?? ""}`}>
                  {cell.image ? <img src={cell.image.src} alt={cell.image.alt} loading="lazy" /> : null}
                  <span>{cell.label}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <ul className={styles.tvPlayers}>
            {tv.players.map((player) => (
              <li key={player.playerId}>
                <strong>{player.name}</strong>
                <span>{player.status}</span>
                {player.value ? <b>{player.value}</b> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {room.status === "result" && room.result ? (
        <div className={styles.result}>
          <h2>{room.result.winnerNames.join(" & ") || "Kein Sieger"}</h2>
          {room.result.solution ? <p>{room.result.solution}</p> : null}
          <ol>
            {room.result.rows.map((row, index) => (
              <li key={row.playerId}>
                <span>{index + 1}.</span>
                <strong>{row.name}</strong>
                <span>{row.label}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
