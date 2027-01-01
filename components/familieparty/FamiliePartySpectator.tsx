"use client";

import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

import Link from "next/link";
import { familiepartySpectatorBetAction } from "@/lib/gameActions";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";
import { useRoom } from "../spiele/useRoom";
import { PrimaerKnopf } from "@/components/ui/hb";

function secondsLeft(until: number | null, now: number): number {
  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
}

function Stage({ fp, code, now }: { fp: PublicFamiliePartyState; code: string; now: number }) {
  const s = sFuer(useSprache());
  const finale = fp.finale;
  if (finale) {
    if (finale.status === "lauf") {
      const gate = finale.window;
      return (
        <section className="fp-watch__stage fp-watch__stage--finale" aria-live="polite">
          <p className="fp-watch__kicker">{s("Finale · Schleuse Horkheim")}</p>
          <h1>{s("Schleusentor")}</h1>
          <p className="fp-watch__lead">
            {s("{name} ist am Tor · Durchgang {gate} von {gates}", { name: finale.currentName ?? s("Niemand"), gate: finale.gate + 1, gates: finale.gates })}
          </p>
          <p className="fp-watch__clock">
            {s(secondsLeft(finale.turnEndsAt, now) === 1 ? "Noch {n} Sekunde" : "Noch {n} Sekunden", { n: secondsLeft(finale.turnEndsAt, now) })}
          </p>
          {gate ? (
            <div className="fp-watch__gate" aria-label={s("Timing-Fenster")}>
              <span>{s("Tor öffnet")}</span>
              <strong>{gate.start <= now && now <= gate.end ? s("JETZT") : s("Warten")}</strong>
              <small>
                {new Date(gate.start).toLocaleTimeString("de-DE", { second: "2-digit", fractionalSecondDigits: 1 })} –{" "}
                {new Date(gate.end).toLocaleTimeString("de-DE", { second: "2-digit", fractionalSecondDigits: 1 })}
              </small>
            </div>
          ) : null}
          <ol className="fp-watch__order">
            {finale.order.map((row, index) => (
              <li key={row.playerId} className={row.isCurrent ? "is-current" : ""}>
                <span>{index + 1}.</span>
                <strong>{row.name}</strong>
                <span>{s("{n} Schlüssel", { n: row.keys })}</span>
                <span>{s("{n} Treffer", { n: row.hits })}</span>
                {row.hasMarker ? <span className="fp-watch__marker">{s("Marke")}</span> : null}
              </li>
            ))}
          </ol>
          {finale.lastAttempt ? (
            <p className="fp-watch__hint">
              {finale.lastAttempt.auto ? s("{name}: automatisch verpasst", { name: finale.lastAttempt.name }) : finale.lastAttempt.hit ? s("{name}: Treffer", { name: finale.lastAttempt.name }) : s("{name}: verpasst", { name: finale.lastAttempt.name })}
            </p>
          ) : null}
        </section>
      );
    }
    return (
      <section className="fp-watch__stage" aria-live="polite">
        <p className="fp-watch__kicker">{s("Siegerehrung")}</p>
        <h1>{finale.result?.winnerNames.join(" & ") || s("Kein Sieger")}</h1>
        <p className="fp-watch__lead">{finale.result?.solution}</p>
        <ol className="fp-watch__result">
          {(finale.result?.rows ?? []).map((row) => (
            <li key={row.playerId} className={row.winner ? "is-winner" : ""}>
              <span>{row.place}.</span>
              <strong>{row.name}</strong>
              <span>{s("{n} Schlüssel", { n: row.keys })}</span>
              <span>{s("{n} Finaltreffer", { n: row.hits })}</span>
              <span>{s("{n} Ruhm", { n: row.coins })}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const game = fp.minigame;
  if (!game) {
    return (
      <section className="fp-watch__stage" aria-live="polite">
        <p className="fp-watch__kicker">{s("Bühne")}</p>
        <h1>{fp.modeLabel}</h1>
        <p className="fp-watch__lead">{fp.lastEvent}</p>
        <p className="fp-watch__hint">{s("Runde {n} von {m} · {name} ist am Zug.", { n: fp.round, m: fp.totalRounds, name: fp.turnName ?? s("Niemand") })}</p>
      </section>
    );
  }

  return (
    <section className="fp-watch__stage" aria-live="polite">
      <p className="fp-watch__kicker">
        {s("Minispiel · {status}", { status: s(game.status === "auswahl" ? "Kartenwahl" : game.status === "wetten" ? "Wettfenster" : game.status === "lauf" ? "Läuft" : "Ergebnis") })}
      </p>
      <h1>{game.status === "auswahl" ? s("Kartenwahl") : s(game.title)}</h1>
      <p className="fp-watch__lead">{game.tv?.instruction ? s(game.tv.instruction) : fp.lastEvent}</p>
      <p className="fp-watch__hint">
        {game.status === "auswahl"
          ? s("{name} wählt · noch {n} Sekunden", { name: game.chooserName ?? s("Die aktive Person"), n: secondsLeft(game.choiceEndsAt ?? now, now) })
          : game.status === "wetten"
            ? s("Noch {n} Sekunden · Einsatz 1 bis 10 Ruhm", { n: secondsLeft(game.bettingEndsAt, now) })
            : game.status === "lauf"
            ? s(secondsLeft(game.endsAt, now) === 1 ? "Noch {n} Sekunde" : "Noch {n} Sekunden", { n: secondsLeft(game.endsAt, now) })
            : s("Die Auswertung steht am TV.")}
      </p>
      {game.status === "auswahl" ? (
        <ul className="fp-choice__cards fp-watch__choices">
          {game.choices.map((choice) => (
            <li key={choice.index} className="fp-choice__card">
              <span className="fp-choice__form">
                {s(choice.form === "time" ? "Zeit" : choice.form === "race" ? "Rennen" : choice.form === "survival" ? "Überleben" : "Schätzen")}
              </span>
              <strong>{s("{n} Sekunden", { n: choice.durationSec })}</strong>
              <span className="fp-choice__reward">
                {s(choice.reward === "duell" ? "Duell mit Einsatz" : "Normale Punkte")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {game.status === "wetten" ? (
        <>
          <ul className="fp-watch__entrants">
            {game.entrants.map((entry) => (
              <li key={entry.id}>
                <span>{entry.name}</span>
                <strong>{s("Quote {q}", { q: entry.odds.toFixed(1).replace(".", ",") })}</strong>
              </li>
            ))}
          </ul>
          {game.myBet ? (
            <p className="fp-watch__hint">
              {s("Dein Einsatz: {n} auf {name} · Quote {q}", { n: game.myBet.stake, name: game.myBet.pickName, q: game.myBet.odds.toFixed(1).replace(".", ",") })}
            </p>
          ) : (
            <form action={familiepartySpectatorBetAction} className="fp-watch__bet">
              <input type="hidden" name="code" value={code} />
              <label>
                <span>{s("Wette auf")}</span>
                <select name="pick" defaultValue={game.entrants[0]?.id}>
                  {game.entrants.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{s("Einsatz")}</span>
                <select name="stake" defaultValue="2">
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {s("{n} Zuschauer-Ruhm", { n: value })}
                    </option>
                  ))}
                </select>
              </label>
              <PrimaerKnopf type="submit" >{s("Wette setzen")}</PrimaerKnopf>
            </form>
          )}
        </>
      ) : null}
      {game.result ? (
        <p className="fp-watch__hint">
          {game.result.ranking.map((row) => `${row.name}: +${row.award}`).join(" · ")}
        </p>
      ) : null}
    </section>
  );
}

export default function FamiliePartySpectator({
  code,
  spectatorId,
  initial,
}: {
  code: string;
  spectatorId: string;
  initial: PublicRoom;
}) {
  const s = sFuer(useSprache());
  const room = useRoom(code, "play", initial);
  const fp = room.familieparty;
  if (!fp) return <p className="gamepad__hint">{s("Die Bühne wird geladen …")}</p>;
  return (
    <main className="fp-watch">
      <header className="fp-watch__head">
        <div>
          <p className="fp-watch__kicker">{s("FamilieParty · Zuschauer")}</p>
          <h1>{s("Bühne")}</h1>
        </div>
        <div className="fp-watch__meta">
          <span>{s("Raum {code}", { code: room.code })}</span>
          <span>{s("{n} Zuschauer-Ruhm", { n: fp.spectatorCoins ?? 0 })}</span>
        </div>
      </header>
      <Stage fp={fp} code={code} now={room.now} />
      <p className="fp-watch__hint" role="status" aria-live="polite">
        {s("Du siehst nur die Bühne. Spielstand, Figuren und Aktionen bleiben bei den Spielenden.")}
      </p>
      <footer className="fp-watch__foot">
        <span>{s("Zuschauer können wetten, aber nicht würfeln, kaufen oder Ergebnisse melden.")}</span>
        <Link href="/bereich/spiele">{s("Zurück zur Konsole")}</Link>
      </footer>
    </main>
  );
}
