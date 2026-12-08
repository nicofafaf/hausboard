"use client";

import {
  BOARD_STAGE_HEIGHT,
  BOARD_STAGE_QUARTERS,
  BOARD_STAGE_WIDTH,
  stageCamera,
  stageEdges,
  stageLabel,
  stagePoint,
  stageNode,
  tokenOffset,
} from "@/lib/games/familieparty/board-stage";
import type { BoardState } from "@/lib/games/familieparty/board-engine";
import { BOARD_EFFECT_LABELS, BOARD_NODES } from "@/lib/games/familieparty/board-graph";
import styles from "./FamiliePartyBoard.module.css";

const EFFECT_ICON: Record<string, string> = {
  start: "⌂",
  taler: "◉",
  schluessel: "⚿",
  duell: "⚔",
  ereignis: "?",
  shop: "◈",
  nacht: "☾",
  gabelung: "⑂",
  finale: "⚑",
};

const PLAYER_COLORS = ["#f6c453", "#7fd1c7", "#ef8f7a", "#b9a7f5"];

export interface FamiliePartyBoardProps {
  state: BoardState;
  /** Feld, auf das die Kamera sanft schaut. */
  focusId?: string | null;
  /** Kompakte Bühne ohne große Überschriften. */
  compact?: boolean;
  /** Person, deren Figur hervorgehoben wird (z. B. während einer Feldaktion). */
  currentId?: string | null;
}

export default function FamiliePartyBoard({
  state,
  focusId,
  compact = false,
  currentId,
}: FamiliePartyBoardProps) {
  const camera = stageCamera(focusId ?? null);
  const edges = stageEdges();
  const players = state.players;
  const path = new Set(state.lastRoll?.path ?? []);
  const current = currentId ?? players[state.turnIndex]?.id ?? null;
  const translateX = BOARD_STAGE_WIDTH / 2 - camera.x * camera.zoom;
  const translateY = BOARD_STAGE_HEIGHT / 2 - camera.y * camera.zoom;
  const goal = stagePoint(state.goal);

  return (
    <section
      className={`${styles.stage}${compact ? ` ${styles.compact}` : ""}`}
      aria-label="FamilieParty-Brett: 20 Felder in fünf Vierteln"
    >
      <div className={styles.head}>
        <div>
          <p className={styles.kicker}>Die Bühne · Norden oben</p>
          <h2 className={styles.title}>Neckarsulm bis Horkheim</h2>
        </div>
        <div className={styles.round}>
          <span>Runde</span>
          <strong>
            {Math.min(state.round, state.totalRounds)}
            <small> / {state.totalRounds}</small>
          </strong>
        </div>
      </div>

      <div className={styles.frame}>
        <div className={styles.north} aria-hidden>
          <span>N</span>
          <i />
        </div>
        <svg
          className={styles.map}
          viewBox={`0 0 ${BOARD_STAGE_WIDTH} ${BOARD_STAGE_HEIGHT}`}
          role="img"
          aria-label={`Brett mit ${players.length} Figuren. Das wandernde Ziel steht auf ${stageLabel(state.goal)}.`}
        >
          <defs>
            <linearGradient id="fpv2-land" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#173a3a" />
              <stop offset="55%" stopColor="#102c31" />
              <stop offset="100%" stopColor="#0b2028" />
            </linearGradient>
            <radialGradient id="fpv2-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f6c453" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#f6c453" stopOpacity="0" />
            </radialGradient>
            <marker
              id="fpv2-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#4d7777" />
            </marker>
          </defs>

          <rect width={BOARD_STAGE_WIDTH} height={BOARD_STAGE_HEIGHT} fill="url(#fpv2-land)" />

          <g
            className={styles.camera}
            style={{
              transform: `translate(${translateX}px, ${translateY}px) scale(${camera.zoom})`,
            }}
          >
            <path
              className={styles.river}
              d="M -30 610 C 180 560, 260 620, 420 585 S 700 545, 820 585 S 1060 505, 1240 470"
              aria-hidden
            />

            {BOARD_STAGE_QUARTERS.map((quarter) => (
              <g key={quarter.id}>
                <rect
                  className={styles.quarter}
                  x={quarter.x}
                  y={quarter.y}
                  width={quarter.width}
                  height={quarter.height}
                  rx={26}
                />
                <text
                  className={styles.quarterLabel}
                  x={quarter.x + 18}
                  y={quarter.y + 27}
                >
                  {quarter.name}
                </text>
              </g>
            ))}

            {edges.map((edge) => (
              <g key={`${edge.from}-${edge.to}`}>
                <path
                  className={`${styles.edge}${edge.shortcut ? ` ${styles.shortcut}` : ""}${
                    path.has(edge.to) && path.has(edge.from) ? ` ${styles.walked}` : ""
                  }`}
                  d={edge.path}
                  markerEnd={edge.shortcut ? undefined : "url(#fpv2-arrow)"}
                />
                {edge.shortcut ? (
                  <text
                    className={styles.shortcutLabel}
                    x={(stagePoint(edge.from).x + stagePoint(edge.to).x) / 2}
                    y={(stagePoint(edge.from).y + stagePoint(edge.to).y) / 2 - 8}
                  >
                    Abkürzung · 2 Taler
                  </text>
                ) : null}
              </g>
            ))}

            {/* Das wandernde Ziel ist eine Marke, kein zusätzlicher Ort. */}
            <g className={styles.goal} transform={`translate(${goal.x} ${goal.y})`}>
              <circle r={44} fill="url(#fpv2-glow)" />
              <path d="M 0 -38 L 0 10" />
              <path d="M 0 -36 L 24 -27 L 0 -18 Z" />
              <text y={-50}>Ziel</text>
            </g>

            {state.players.map((player) => {
              const node = stageNode(player.position);
              const point = stagePoint(player.position);
              const same = state.players.filter((entry) => entry.position === player.position);
              const index = same.findIndex((entry) => entry.id === player.id);
              const offset = tokenOffset(index, same.length);
              const isCurrent = player.id === current;
              const color = PLAYER_COLORS[state.players.findIndex((entry) => entry.id === player.id) % PLAYER_COLORS.length];
              return (
                <g
                  key={`token-${player.id}`}
                  className={`${styles.token}${isCurrent ? ` ${styles.currentToken}` : ""}`}
                  transform={`translate(${point.x + offset.x} ${point.y + offset.y})`}
                  aria-label={`${player.name} auf ${stageLabel(node.id)}`}
                >
                  <circle r={12} fill={color} />
                  <text y={4}>{player.name.slice(0, 1).toUpperCase()}</text>
                </g>
              );
            })}

            {state.pending ? (
              <g
                className={styles.choice}
                transform={`translate(${stagePoint(state.pending.nodeId).x} ${
                  stagePoint(state.pending.nodeId).y - 58
                })`}
              >
                <rect x={-58} y={-18} width={116} height={30} rx={15} />
                <text y={3}>Weg wählen</text>
              </g>
            ) : null}

            {/* Knoten zuletzt, damit Figuren und Ziel darunter nicht verdecken. */}
            {BOARD_NODES.map((node) => {
              const nodeId = node.id;
              const point = stagePoint(nodeId);
              const onPath = path.has(nodeId);
              const isCurrent = state.players.some(
                (player) => player.id === current && player.position === nodeId,
              );
              return (
                <g
                  key={`node-${nodeId}`}
                  className={[
                    styles.node,
                    styles[`effect-${node.effect.kind}`] ?? "",
                    node.night ? styles.night : "",
                    onPath ? styles.onPath : "",
                    isCurrent ? styles.current : "",
                  ].join(" ")}
                  transform={`translate(${point.x} ${point.y})`}
                >
                  <title>
                    {stageLabel(nodeId)} · {BOARD_EFFECT_LABELS[node.effect.kind]}
                    {node.night && node.effect.kind !== "nacht" ? " · Nachtfeld" : ""}
                  </title>
                  <circle className={styles.nodeRing} r={25} />
                  <circle className={styles.nodeCore} r={19} />
                  <text className={styles.nodeIcon} y={6}>
                    {EFFECT_ICON[node.effect.kind] ?? "•"}
                  </text>
                  <text className={styles.nodeLabel} y={43}>
                    {stageLabel(nodeId)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        <div className={styles.legend} aria-hidden>
          <span><i className={styles.legendCoin} /> Taler</span>
          <span><i className={styles.legendKey} /> Schlüssel</span>
          <span><i className={styles.legendNight} /> Nacht</span>
          <span><i className={styles.legendPath} /> Abkürzung</span>
        </div>
      </div>

      <ol className={styles.players}>
        {state.players.map((player) => {
          const nodeIndex = stageNode(player.position).index + 1;
          const color = PLAYER_COLORS[state.players.findIndex((entry) => entry.id === player.id) % PLAYER_COLORS.length];
          return (
            <li key={player.id} className={player.id === current ? styles.turn : undefined}>
              <span className={styles.swatch} style={{ background: color }} />
              <strong>{player.name}</strong>
              <span>{nodeIndex}/20</span>
              <span>{player.coins} Taler</span>
              <span>
                {player.keys.haus + player.keys.golden + player.keys.rostig} Schlüssel
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
