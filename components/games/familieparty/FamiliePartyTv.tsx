"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { PublicFamiliePartyState, PublicRoom } from "@/lib/games/engine";
import { fieldKindLabel } from "@/lib/games/familieparty/board";
import { useRoom } from "../useRoom";

function totalKeys(keys: PublicFamiliePartyState["keys"][string] | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

function CityBoard({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const board = fp.board;
  if (!board) return null;
  const currentPosition = fp.turnId ? (fp.positions[fp.turnId] ?? 0) : null;

  return (
    <div className="fp-board" aria-label="Stadtkarte">
      <div className="fp-board__legend">
        {board.quarters.map((quarter) => (
          <span key={quarter.id} className={`fp-quarter fp-quarter--${quarter.id}`}>
            {quarter.name}
          </span>
        ))}
      </div>
      <ol className="fp-board__grid">
        {board.fields.map((field) => {
          const people = room.players.filter(
            (player) => (fp.positions[player.id] ?? 0) === field.index,
          );
          const shortcut = board.shortcuts.find((entry) => entry.from === field.id);
          const destination = shortcut
            ? board.fields.find((entry) => entry.id === shortcut.to)?.name
            : null;
          const isCurrent = currentPosition === field.index;
          return (
            <li
              key={field.id}
              className={[
                "fp-field",
                `fp-field--${field.kind}`,
                `fp-field--q-${field.quarter}`,
                isCurrent ? "is-current" : "",
                field.kind === "sluice" ? "is-finale" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={`Feld ${field.index + 1}: ${field.name}, ${field.kind}`}
            >
              <span className="fp-field__number">{field.index + 1}</span>
              <span className="fp-field__name">{field.name}</span>
              <span className="fp-field__kind">{fieldKindLabel(field.kind)}</span>
              {shortcut && destination ? (
                <span className="fp-field__shortcut">Abkürzung → {destination}</span>
              ) : null}
              {people.length > 0 ? (
                <span className="fp-field__people" aria-label={`Hier: ${people.map((player) => player.name).join(", ")}`}>
                  {people.map((player) => {
                    const leader = fp.leaderIds.includes(player.id);
                    return (
                      <span
                        key={player.id}
                        className={[
                          "fp-token",
                          leader ? "is-leader" : "",
                          player.id === fp.turnId ? "is-turn" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        title={player.name}
                      >
                        {player.name.slice(0, 1)}
                        {leader ? <span className="fp-token__lantern" aria-label="Laterne">●</span> : null}
                      </span>
                    );
                  })}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function DuelBanner({ fp }: { fp: PublicFamiliePartyState }) {
  const duel = fp.duel ?? fp.lastDuel;
  if (!duel) return null;
  return (
    <section className={`fp-duel ${duel.status === "entschieden" ? "is-done" : ""}`} aria-live="assertive">
      <p className="fp-duel__kicker">
        {duel.status === "reiz" ? "Duell-Ansage" : "Duell entschieden"}
      </p>
      <div className="fp-duel__names">
        <strong>{duel.challengerName}</strong>
        <span aria-hidden>⚔</span>
        <strong>{duel.targetName}</strong>
      </div>
      <p className="fp-duel__stake">Einsatz {duel.stake} Taler</p>
      <p className="fp-duel__message">
        {duel.status === "reiz" ? "Jetzt tippen – die Serverzeit entscheidet." : duel.message}
      </p>
    </section>
  );
}

function secondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function MinigameStage({ fp, now }: { fp: PublicFamiliePartyState; now: number }) {
  const game = fp.minigame;
  if (!game) return null;
  const tv = game.tv;
  const countdown = game.status === "lauf" && now < game.countdownEndsAt;
  return (
    <section className="fp-game" aria-live="polite" aria-label={`Minispiel ${game.title}`}>
      <header className="fp-game__head">
        <div>
          <p className="fp-game__kicker">
            Minispiel · {game.status === "wetten" ? "Wetten" : game.status === "lauf" ? (countdown ? "Countdown" : "Aufgabe") : "Auswertung"}
          </p>
          <h2>{game.title}</h2>
        </div>
        <p className="fp-game__clock">
          {game.status === "wetten"
            ? `Noch ${secondsLeft(game.bettingEndsAt, now)} s`
            : game.status === "lauf"
              ? countdown
                ? `Start in ${secondsLeft(game.countdownEndsAt, now)}`
                : `Noch ${secondsLeft(game.endsAt, now)} s`
              : "Ergebnis"}
        </p>
      </header>

      {game.status === "wetten" ? (
        <>
          <p className="fp-game__instruction">
            Am Handy auf eine Person wetten · Einsatz 1 bis 10 Taler · Gewinnquote folgt der Rangfolge.
          </p>
          <ul className="fp-game__entrants">
            {game.entrants.map((entry, index) => (
              <li key={entry.id}>
                <span>{index + 1}.</span>
                <strong>{entry.name}</strong>
                <small>Quote {entry.odds.toFixed(1).replace(".", ",")}</small>
              </li>
            ))}
          </ul>
          {game.bets.length > 0 ? (
            <ul className="fp-game__bets">
              {game.bets.map((bet) => (
                <li key={bet.playerId}>
                  {bet.playerName}: {bet.stake} auf {bet.pickName} · Quote {bet.odds.toFixed(1).replace(".", ",")}
                  {bet.payout !== null ? ` · ${bet.payout} Taler` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="fp-game__hint">Noch keine Wette. Das Handy bleibt bei dir.</p>
          )}
        </>
      ) : tv ? (
        <>
          <p className="fp-game__instruction">{tv.instruction}</p>
          {tv.detail ? <p className="fp-game__detail">{tv.detail}</p> : null}
          {countdown ? (
            <p className="fp-game__countdown" aria-live="assertive">
              {secondsLeft(game.countdownEndsAt, now)}
            </p>
          ) : (
            <>
              <ol
                className={`fp-game__grid fp-game__grid--${tv.columns}`}
                aria-label={`${game.title} Bühne`}
              >
                {tv.cells.map((cell, index) => (
                  <li key={`${cell.label}-${index}`} className={`fp-game__cell is-${cell.tone ?? "idle"}`}>
                    {cell.label}
                  </li>
                ))}
              </ol>
              <ul className="fp-game__players" aria-label="Spielerstatus">
                {tv.players.map((row) => (
                  <li key={row.playerId} className={`is-${row.tone ?? "idle"}`}>
                    <strong>{row.name}</strong>
                    <span>{row.status}</span>
                    {row.value ? <b>{row.value}</b> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tv.solution ? <p className="fp-game__solution">Auflösung: {tv.solution}</p> : null}
        </>
      ) : (
        <p className="fp-game__instruction">Das Minispiel wird geladen …</p>
      )}

      {game.status === "ergebnis" && game.result ? (
        <ol className="fp-game__result" aria-label="Ergebnis">
          {game.result.ranking.map((row) => (
            <li key={row.playerId}>
              <span>{row.name}</span>
              <strong>+{row.award} Taler</strong>
            </li>
          ))}
        </ol>
      ) : null}
      {game.status === "ergebnis" && game.result?.tiedTop ? (
        <p className="fp-game__hint">Gleichstand: Die betroffenen Plätze teilen die Rangsumme.</p>
      ) : null}
    </section>
  );
}

function ShopOffer({ fp }: { fp: PublicFamiliePartyState }) {
  return (
    <section className="fp-shop" aria-label="Shop-Angebot">
      <p className="fp-shop__kicker">Shop-Angebot · Taler</p>
      <ul>
        {fp.shop.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong>
            <span>{item.price}</span>
            <small>{item.effect}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function InventoryBoard({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  return (
    <section className="fp-bags" aria-label="Gepäck">
      <p className="fp-bags__kicker">Gepäck · höchstens 3</p>
      <ul>
        {room.players.map((player) => {
          const items = fp.inventory[player.id] ?? [];
          return (
            <li key={player.id}>
              <span className="fp-bags__person">{player.name}</span>
              <span className="fp-bags__coins">{fp.coins[player.id] ?? 0} Taler</span>
              <span className="fp-bags__items">
                {items.length === 0
                  ? "leer"
                  : items.map((id) => fp.shop.find((item) => item.id === id)?.name ?? id).join(" · ")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Rail({ room, fp }: { room: PublicRoom; fp: PublicFamiliePartyState }) {
  const maxKeys = Math.max(0, ...room.ranking.map((row) => row.value));
  return (
    <aside className="fp-rail" aria-label="Live-Rangliste">
      <div className="fp-rail__turn">
        <p className="fp-rail__kicker">
          {room.phase === "finale" ? "Finale" : room.phase === "feld" ? "Feldaktion" : "Am Zug"}
        </p>
        <h2>{room.phase === "finale" ? "Schleuse Horkheim" : (fp.turnName ?? "Niemand")}</h2>
        <p>
          Runde {Math.min(fp.round, fp.totalRounds)} von {fp.totalRounds}
          {fp.lastRoundDouble && fp.round >= fp.totalRounds ? " · zählt doppelt" : ""}
        </p>
      </div>

      <ol className="fp-rail__list">
        {room.ranking.map((row, index) => {
          const leader = fp.leaderIds.includes(row.playerId);
          const player = room.players.find((entry) => entry.id === row.playerId);
          return (
            <li key={row.playerId} className={leader ? "is-leader" : undefined}>
              <span className="fp-rail__place">{index + 1}.</span>
              <span className="fp-rail__person">
                {row.name}
                {leader ? <span className="fp-rail__lantern">Laterne</span> : null}
              </span>
              <span className="fp-rail__keys">
                {totalKeys(fp.keys[row.playerId])} Schlüssel
              </span>
              <span className="fp-rail__small">
                Feld {(fp.positions[row.playerId] ?? 0) + 1} · {fp.coins[row.playerId] ?? 0} Taler
              </span>
              <span className="fp-rail__bag">
                {(fp.inventory[row.playerId] ?? [])
                  .map((id) => fp.shop.find((item) => item.id === id)?.name ?? id)
                  .join(" · ") || "Gepäck leer"}
              </span>
              {player?.guest ? <span className="fp-rail__guest">Gast</span> : null}
            </li>
          );
        })}
      </ol>

      <p className="fp-rail__event" aria-live="polite">
        {fp.lastEvent}
      </p>
      {fp.lastField ? (
        <div className="fp-rail__field">
          <span>{fp.lastField.name}</span>
          <strong>{fp.lastField.reward ?? "Feld ausgelöst"}</strong>
          {fp.lastField.shortcut ? <small>{fp.lastField.shortcut}</small> : null}
        </div>
      ) : null}
      <p className="fp-rail__hint">
        {maxKeys > 0
          ? "Laterne = Führung. Verfolger: bei 1 oder 2 ein Feld Aufwind."
          : "Noch kein Schlüssel: Die Laterne teilt sich bei Gleichstand."}
      </p>
    </aside>
  );
}

/** Die Bühne: Stadtkarte, Figuren, Laterne, Rundenzähler und Finale. */
export default function FamiliePartyTv({ code, initial }: { code: string; initial: PublicRoom }) {
  const room = useRoom(code, "tv", initial);
  const fp = room.familieparty;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(target.tagName)) return;
      const step = Math.max(240, window.innerHeight * 0.8);
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        window.scrollBy({ top: step, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        window.scrollBy({ top: -step, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "Home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        event.preventDefault();
      } else if (event.key === "End") {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!fp) {
    return (
      <main className="game-tv fp-tv">
        <p className="game-tv__hint">FamilieParty wird geladen …</p>
      </main>
    );
  }

  if (room.phase === "lobby") {
    return (
      <main className="game-tv fp-tv fp-tv--lobby">
        <header className="fp-tv__head">
          <p className="fp-tv__kicker">FamilieParty · Lobby</p>
          <p className="game-tv__room">Raum {room.code}</p>
        </header>
        <section className="fp-lobby">
          <div className="fp-lobby__intro">
            <p className="fp-lobby__kicker">Neckarsulm · Heilbronn · Schleuse Horkheim</p>
            <h1>Mitspielen</h1>
            <p className="fp-lobby__code">{room.code}</p>
            <p className="fp-lobby__path">/spiele/familieparty/{room.code}</p>
            <p className="fp-lobby__meta">
              {fp.modeLabel} · {fp.durationMin} Minuten · {fp.totalRounds} Runden · bis{" "}
              {fp.maxPlayers} Spieler
            </p>
            <ul className="fp-lobby__players" aria-label="Spieler in der Lobby">
              {room.players.map((player) => (
                <li key={player.id}>
                  <span className="fp-lobby__dot" aria-hidden />
                  {player.name}
                  {player.id === room.hostId ? " · Gastgeber" : ""}
                </li>
              ))}
            </ul>
            <p className="fp-lobby__hint">
              Am Handy den Raum öffnen. Gestartet wird von der Gastgeber-Person.
            </p>
          </div>
          <CityBoard room={room} fp={fp} />
        </section>
      </main>
    );
  }

  return (
    <main
      className={`game-tv fp-tv${room.phase === "finale" ? " fp-tv--finale" : ""}`}
      tabIndex={0}
      aria-label="FamilieParty TV-Bühne, mit Pfeiltasten scrollen"
    >
      <header className="fp-tv__head">
        <div>
          <p className="fp-tv__kicker">{fp.modeLabel}</p>
          <h1 className="fp-tv__title">
            {room.phase === "finale" ? "Finale an der Schleuse" : "Die Stadtkarte"}
          </h1>
        </div>
        <div className="fp-tv__status">
          <p>
            Runde <strong>{Math.min(fp.round, fp.totalRounds)}</strong> von {fp.totalRounds}
          </p>
          <p>Raum {room.code}</p>
          {fp.lastRoundDouble && fp.round >= fp.totalRounds ? (
            <span className="fp-badge">Letzte Runde zählt doppelt</span>
          ) : null}
        </div>
      </header>

      {room.phase === "finale" ? (
        <section className="fp-final" aria-label="Finale">
          <p className="fp-final__kicker">Alle Schlüssel an der Schleuse Horkheim</p>
          <h2>
            {fp.winnerNames.length > 0
              ? fp.winnerNames.join(" & ")
              : "Diesmal ohne Sieger"}
          </h2>
          <p className="fp-final__sub">
            {fp.winnerNames.length > 1
              ? "teilen sich den Sieg"
              : fp.winnerNames.length === 1
                ? "gewinnt FamilieParty"
                : "Die Stadtrunde ist vorbei"}
          </p>
          <p className="fp-final__meta">
            {room.totalRounds} Runden · {room.players.length} Spieler · {fp.durationMin} Minuten
          </p>
        </section>
      ) : null}

      {fp.minigame ? <MinigameStage fp={fp} now={room.now} /> : <DuelBanner fp={fp} />}

      {!fp.minigame ? (
        <>
          <div className="fp-stage">
            <CityBoard room={room} fp={fp} />
            <Rail room={room} fp={fp} />
          </div>

          <section className="fp-economy" aria-label="Wirtschaft">
            <ShopOffer fp={fp} />
            <InventoryBoard room={room} fp={fp} />
          </section>
        </>
      ) : null}

      <footer className="fp-tv__foot">
        <span>{fp.modeLabel}</span>
        <span>
          {fp.minigame
            ? `${fp.minigame.title} · ${fp.minigame.status === "wetten" ? "Wetten am Handy" : fp.minigame.status === "lauf" ? "Jetzt spielen" : "Auswertung"}`
            : room.phase === "finale"
              ? "Nochmal am Handy der Gastgeber-Person"
              : room.phase === "feld"
                ? `${fp.turnName ?? "Jemand"} löst das Feld aus`
                : `${fp.turnName ?? "Jemand"} würfelt`}
        </span>
        <Link href="/bereich/spiele">Zurück zur Konsole</Link>
      </footer>
    </main>
  );
}
