"use client";

import { useMemo, useState } from "react";
import {
  boardRanking,
  type BoardPlayerSeed,
} from "@/lib/games/familieparty/board-engine";
import { boardNode, boardNodeLabel } from "@/lib/games/familieparty/board-graph";
import {
  buyFamilyShopItem,
  chooseFamilyJunction,
  chooseFamilyMinigame,
  closeFamilyShop,
  createFamilyGame,
  familyActor,
  familyPhonePlayerId,
  familyShopReason,
  finishFamilyMinigame,
  recordFamilyDuelHeat,
  recordFamilyHeat,
  rollFamilyTurn,
  useFamilyInventoryItem,
  type FamilyGameState,
} from "@/lib/games/familieparty/game-v2";
import { familyMinigameAwards } from "@/lib/games/familieparty/economy-v2";
import type { FamilyItemId } from "@/lib/games/familieparty/items-v2";
import type { MinigameCategory } from "@/lib/games/familieparty/minigame-pool";
import FamiliePartyBoard from "./FamiliePartyBoard";
import FamiliePartyPhone from "./FamiliePartyPhone";
import MinigameHeat from "./MinigameHeat";
import DuelStage from "./DuelStage";
import styles from "./FamiliePartyLocal.module.css";

const ROUND_CHOICES = [10, 15, 20, 30, 40, 50, 60] as const;

const CATEGORY_LABEL: Record<MinigameCategory, string> = {
  time: "Zeit",
  race: "Rennen",
  survival: "Überleben",
  estimate: "Schätzen",
  memory: "Gedächtnis",
  map: "Karte",
};

function namesOf(game: FamilyGameState): Record<string, string> {
  return Object.fromEntries(game.board.players.map((player) => [player.id, player.name]));
}

export default function FamiliePartyLocal() {
  const [setupNames, setSetupNames] = useState(["", "", "", ""]);
  const [playerCount, setPlayerCount] = useState(4);
  const [rounds, setRounds] = useState<number>(10);
  const [game, setGame] = useState<FamilyGameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const names = useMemo(() => (game ? namesOf(game) : {}), [game]);

  function start() {
    const seeds: BoardPlayerSeed[] = Array.from({ length: playerCount }, (_, index) => ({
      id: `p:${index + 1}`,
      name: setupNames[index].trim() || `Person ${index + 1}`,
    }));
    setError(null);
    setGame(createFamilyGame(seeds, { totalRounds: rounds }));
  }

  function act(action: (current: FamilyGameState) => FamilyGameState) {
    if (!game) return;
    try {
      setGame(action(game));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Das ging gerade nicht.");
    }
  }

  if (!game) {
    return (
      <main className={styles.setup}>
        <div className={styles.setupCard}>
          <p className={styles.kicker}>FamilieParty · Brettabend</p>
          <h1>Eine Stadt. Zwanzig Felder. Ein Abend.</h1>
          <p className={styles.lead}>
            Das TV zeigt die Bühne, das Handy steuert. Diese Runde läuft ohne Konto und ohne
            Raumcode: Alle sitzen zusammen, das Gerät wandert weiter.
          </p>

          <fieldset className={styles.people}>
            <legend>Wer spielt mit?</legend>
            {[0, 1, 2, 3].map((index) => (
              <label key={index} className={index >= playerCount ? styles.off : ""}>
                <span>Platz {index + 1}</span>
                <input
                  value={setupNames[index]}
                  maxLength={18}
                  placeholder={`Person ${index + 1}`}
                  disabled={index >= playerCount}
                  onChange={(event) => {
                    const next = [...setupNames];
                    next[index] = event.target.value;
                    setSetupNames(next);
                  }}
                />
              </label>
            ))}
          </fieldset>

          <div className={styles.setupRow}>
            <fieldset>
              <legend>Spieler</legend>
              <div className={styles.chips}>
                {[2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={count === playerCount ? styles.chipActive : styles.chip}
                    onClick={() => setPlayerCount(count)}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>Runden</legend>
              <select
                className={styles.select}
                value={rounds}
                onChange={(event) => setRounds(Number(event.target.value))}
              >
                {ROUND_CHOICES.map((value) => (
                  <option key={value} value={value}>
                    {value} Runden
                  </option>
                ))}
              </select>
            </fieldset>
          </div>

          <ul className={styles.rules}>
            <li>20 Felder, fünf Viertel, zwei Gabelungen und zwei Shortcuts für je 2 Taler.</li>
            <li>Jede Runde ein Minispiel. Jede Karte höchstens einmal pro Partie.</li>
            <li>Duell: zufälliger Gegner, zufälliger Einsatz, Best of 3.</li>
            <li>Die letzten fünf Runden verdoppeln positive Feld- und Minispielgewinne.</li>
          </ul>

          <button type="button" className={styles.start} onClick={start}>
            Partie starten
          </button>
          <p className={styles.small}>2 bis 4 Personen · 10 bis 60 Runden · ein Gerät</p>
        </div>
      </main>
    );
  }

  const actor = familyActor(game);
  const actorId = familyPhonePlayerId(game);
  const focus = actor?.position ?? null;
  const current = actor;
  const shop = game.stage === "shop" ? game.shop : [];
  const shopReason = game.stage === "shop" ? familyShopReason(game) : null;
  const finished = game.stage === "finished";

  return (
    <main className={styles.game}>
      <header className={styles.top}>
        <div>
          <p className={styles.kicker}>FamilieParty · Brettabend</p>
          <h1>Die Stadtkarte</h1>
        </div>
        <div className={styles.topStats}>
          <span>{game.board.players.length} Figuren</span>
          <span>{game.board.totalRounds} Runden</span>
          <button
            type="button"
            className={styles.restart}
            onClick={() => {
              setGame(null);
              setError(null);
            }}
          >
            Neu aufbauen
          </button>
        </div>
      </header>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.layout}>
        <section className={styles.tv} aria-label="TV-Bühne">
          <FamiliePartyBoard state={game.board} focusId={focus} currentId={actorId} />
          <div className={styles.event}>
            <p className={styles.eventKicker}>Am Tisch</p>
            <p>{game.message}</p>
          </div>
        </section>

        <aside className={styles.phone} aria-label="Handy">
          <p className={styles.deviceLabel}>Handy · {current?.name ?? "Auswertung"}</p>
          {finished ? (
            <ResultPanel game={game} onRestart={() => setGame(null)} />
          ) : game.stage === "minigame-offer" ? (
            <div className={styles.offer}>
              <p className={styles.offerKicker}>Minispiel · Kartenwahl</p>
              <h2>{current?.name ?? "Jemand"} wählt</h2>
              <p className={styles.offerHint}>
                Drei Karten, möglichst verschiedene Kategorien. Die Karte verschwindet für diese Partie.
              </p>
              {game.offer.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className={styles.offerCard}
                  onClick={() => {
                    const next = chooseFamilyMinigame(game, card.id);
                    if (next.minigame && next.minigame.playerIds.length === 0) {
                      setGame(finishFamilyMinigame(next));
                    } else {
                      setGame(next);
                    }
                  }}
                >
                  <span>{CATEGORY_LABEL[card.category]}</span>
                  <strong>{card.title}</strong>
                  <small>
                    {card.duelCapable ? "auch duellfähig" : card.isMap ? "einmal pro Partie" : "freies Spiel"}
                  </small>
                </button>
              ))}
            </div>
          ) : game.stage === "minigame" && game.minigame && actor ? (
            <div className={styles.heat}>
              <div className={styles.heatHead}>
                <div>
                  <p className={styles.kicker}>Minispiel · Durchgang</p>
                  <h2>{game.minigame.card.title}</h2>
                </div>
                <span>
                  {Math.min(game.minigame.index + 1, game.minigame.playerIds.length)} /{" "}
                  {game.minigame.playerIds.length}
                </span>
              </div>
              {game.minigame.skipped.length > 0 ? (
                <p className={styles.small}>
                  Setzt aus: {game.minigame.skipped.map((id) => names[id]).join(", ")}
                </p>
              ) : null}
              <MinigameHeat
                key={`${game.minigame.card.id}-${game.minigame.index}`}
                card={game.minigame.card}
                player={{ id: actor.id, name: actor.name }}
                seed={game.minigame.seed + game.minigame.index * 104729}
                onDone={(outcome) => {
                  const withHeat = recordFamilyHeat(game, outcome);
                  if (
                    withHeat.minigame &&
                    withHeat.minigame.index >= withHeat.minigame.playerIds.length
                  ) {
                    setGame(finishFamilyMinigame(withHeat));
                  } else {
                    setGame(withHeat);
                  }
                }}
              />
            </div>
          ) : game.stage === "duel" && game.duel ? (
            <DuelStage
              session={game.duel}
              names={names}
              onWinner={(winnerId) => act((currentGame) => recordFamilyDuelHeat(currentGame, winnerId))}
            />
          ) : (
            <FamiliePartyPhone
              state={game.board}
              actorId={actorId}
              shop={shop}
              shopLockReason={shopReason}
              disabled={
                game.stage !== "turn" && game.stage !== "junction" && game.stage !== "shop"
              }
              message={game.message}
              onRoll={() => act((currentGame) => rollFamilyTurn(currentGame))}
              onChooseJunction={(to) =>
                act((currentGame) => chooseFamilyJunction(currentGame, to))
              }
              onBuy={(itemId) =>
                act((currentGame) => buyFamilyShopItem(currentGame, itemId as FamilyItemId))
              }
              onUseItem={(itemId, targetId) =>
                act((currentGame) => useFamilyInventoryItem(currentGame, itemId, targetId))
              }
              onCloseShop={() => act((currentGame) => closeFamilyShop(currentGame))}
              phaseLabel={
                game.stage === "shop"
                  ? "Shop"
                  : game.stage === "junction"
                    ? "Gabelung"
                    : "Dein Zug"
              }
            />
          )}

          {game.lastAwards && Object.keys(game.lastAwards).length > 0 ? (
            <div className={styles.awards} aria-live="polite">
              <p className={styles.offerKicker}>Letzte Wertung</p>
              {Object.entries(game.lastAwards).map(([id, coins]) => (
                <span key={id}>
                  {names[id]} +{coins}
                </span>
              ))}
            </div>
          ) : null}
        </aside>
      </div>

      <footer className={styles.foot}>
        <span>
          Ziel: {boardNodeLabel(game.board.goal)} · {boardNode(game.board.goal)?.effect.kind}
        </span>
        <span>
          {game.board.pending
            ? "Gabelung offen"
            : `Runde ${Math.min(game.board.round, game.board.totalRounds)} von ${game.board.totalRounds}`}
        </span>
        <span>Minispiele: {familyMinigameAwards(game.board.players.length).join(" / ")} Taler</span>
      </footer>
    </main>
  );
}

function ResultPanel({
  game,
  onRestart,
}: {
  game: FamilyGameState;
  onRestart: () => void;
}) {
  const ranking = boardRanking(game.board);
  const winners = ranking.filter((row) => row.winner);
  return (
    <div className={styles.result}>
      <p className={styles.kicker}>Siegerehrung</p>
      <h2>{winners.map((row) => row.name).join(" & ") || "Kein Sieger"}</h2>
      <p className={styles.small}>Schlüssel, dann Taler, dann Position.</p>
      <ol>
        {ranking.map((row) => (
          <li key={row.playerId} className={row.winner ? styles.winner : ""}>
            <span>{row.place}.</span>
            <strong>{row.name}</strong>
            <span>{row.keys} Schlüssel</span>
            <span>{row.coins} Taler</span>
            <span>Feld {row.positionIndex + 1}</span>
          </li>
        ))}
      </ol>
      <button type="button" className={styles.start} onClick={onRestart}>
        Nochmal
      </button>
    </div>
  );
}
