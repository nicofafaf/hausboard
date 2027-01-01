"use client";

import { useCallback, useEffect, useState } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import { FAMILY_MINIGAME_ACTIVE_IDS, familyMinigameDescription, familyMinigameTitle } from "@/lib/familieparty/minigames/framework";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";
import type { SofortPublic } from "@/lib/familieparty/sofort-types";
import HeilbronnStage from "../HeilbronnStage";
import { uebersetzeTvView } from "@/lib/familieparty/minigames/i18n";
import { Fehler, Icon, Karte, Laden, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import styles from "./Sofort.module.css";
import { BrandCorner } from "@/components/brand";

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
  const s = sFuer(useSprache());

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
        setError(data.error ?? s("Der Raum lässt sich nicht öffnen."));
        return;
      }
      setChoice({ code: data.code, token: data.token });
    } catch {
      setError(s("Der Raum lässt sich nicht öffnen."));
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
      if (!data.ok) setError(data.error ?? s("Der Start geht noch nicht."));
      await load(choice.code);
    } catch {
      setError(s("Der Start geht noch nicht."));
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
        <div className={styles.tvInner}>
          <Laden label={s("Raum öffnet …")} />
        </div>
      </main>
    );
  }

  if (!choice || !room) {
    return (
      <main className={styles.tv}>
        <BrandCorner className={styles.brandcorner} />
        <div className={styles.tvInner}>
          <header className={styles.tvHead}>
            <div>
              <p className={styles.kicker}>{s("FamilieParty · ohne Partie")}</p>
              <h1>{s("Sofortspiel")}</h1>
              <p className={styles.lead}>{s("Ein Spiel, ein Durchgang, ein Sieger. Kein Brett, keine Ruhm.")}</p>
            </div>
          </header>
          {error ? (
            <Fehler
              title={s("Das hat nicht geklappt.")}
              text={error}
              action={<PrimaerKnopf onClick={() => window.location.reload()}>{s("Nochmal")}</PrimaerKnopf>}
            />
          ) : null}
          <div className={styles.gameGrid} aria-label={s("Spiel wählen")}>
            {SOFORT_GAMES.map((id) => (
              <SekundaerKnopf
                key={id}
                type="button"
                className={styles.gameButton}
                onClick={() => void open(id)}
                disabled={busy}
              >
                <strong>{s(familyMinigameTitle(id))}</strong>
                <span>{s(familyMinigameDescription(id))}</span>
              </SekundaerKnopf>
            ))}
          </div>
          <p className={styles.footnote}>
            {s("Am Handy {code} eingeben. Zurück geht es jederzeit.", { code: `"${s("Code am TV")}"` })}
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
            <p className={styles.kicker}>{s("Sofortspiel · ein Durchgang")}</p>
            <h1>{room.title}</h1>
          </div>
          <SekundaerKnopf type="button" className={styles.quiet} onClick={back}>
            <Icon name="chevron-left" size={20} /> {s("Zurück")}
          </SekundaerKnopf>
        </header>

        {error ? (
          <Fehler
            title={s("Das hat nicht geklappt.")}
            text={error}
            action={<PrimaerKnopf onClick={() => window.location.reload()}>{s("Nochmal")}</PrimaerKnopf>}
          />
        ) : null}

        {room.status === "lobby" ? (
          <Karte as="section" className={styles.lobby} aria-label={s("Beitritt")}>
            <Karte as="div" className={styles.codeBox}>
              <p>{s("Mitspielen")}</p>
              <strong>{room.code}</strong>
              <small>/familieparty/spiel/sofort/{room.code}</small>
            </Karte>
            <Karte as="div" className={styles.lobbySide}>
              <h2>{s("Wer ist dabei?")}</h2>
              <ul className={styles.players}>
                {room.players.map((player) => (
                  <li key={player.id}>{player.name}</li>
                ))}
                {room.players.length === 0 ? <li className={styles.muted}>{s("Noch niemand.")}</li> : null}
              </ul>
              <p className={styles.hint}>{s("Mindestens zwei Handys. Kein Konto nötig, wenn du eingeloggt bist.")}</p>
              <PrimaerKnopf
                type="button"
                className={styles.primary}
                onClick={() => void start()}
                disabled={busy || room.players.length < 2}
              >
                {room.players.length < 2 ? s("Warte auf die zweite Person") : s("Durchgang starten")}
              </PrimaerKnopf>
            </Karte>
          </Karte>
        ) : null}

        {room.status !== "lobby" ? (
          <SofortTvStage room={room} />
        ) : null}

        {room.status === "result" ? (
          <div className={styles.actions}>
            <PrimaerKnopf type="button" className={styles.primary} onClick={back}>
              {s("Zurück zur Auswahl")}
            </PrimaerKnopf>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function SofortTvStage({ room }: { room: SofortPublic }) {
  const s = sFuer(useSprache());
  const tv = uebersetzeTvView(room.tv, s);
  const countdown =
    room.status === "countdown" && room.countdownEndsAt
      ? Math.max(1, Math.ceil((room.countdownEndsAt - Date.now()) / 1000))
      : null;
  return (
    <section className={styles.stage} aria-live="polite">
      <div className={styles.stageHead}>
        <p>{room.status === "result" ? s("Ergebnis") : countdown ? s("Gleich geht es los") : s("Aufgabe")}</p>
        <span>
          {room.status === "result"
            ? s("Sieger")
            : countdown
              ? s("Start in {n}", { n: countdown })
              : room.endsAt
                ? s("Noch {n} s", { n: Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000)) })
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
            <figure className={styles.photo}>
              <img src={tv.image.src} alt={tv.image.alt} />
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
        <Karte as="div" className={styles.result}>
          <h2>{room.result.winnerNames.join(" & ") || s("Kein Sieger")}</h2>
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
        </Karte>
      ) : null}
    </section>
  );
}
