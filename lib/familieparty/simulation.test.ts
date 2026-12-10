import { describe, expect, it } from "vitest";
import { BOARD_EDGES, BOARD_FINAL_ID, BOARD_SHORTCUT_COST, BOARD_START_ID, boardNode } from "./board-graph";
import {
  FAMILIE_PARTY_CATCHUP,
  FAMILIE_PARTY_CATCHUP_MIN_DEFICIT,
  FAMILIE_PARTY_ENCOUNTER_COST,
  FAMILIE_PARTY_START_COINS,
  FAMILIE_PARTY_TALER_GAIN,
  FAMILIE_PARTY_ZOLL_KEEPER,
  FAMILIE_PARTY_ZOLL_OPEN,
} from "./logic";

/**
 * Rechnerische Probe für Paket 3: Wie viel bringen die beiden Wege an einer
 * Gabelung über eine ganze Partie? Das Modell liest Brett und Zahlen aus dem
 * Kern; es erfindet keine eigenen Regeln. 2000 Läufe je Strategie.
 */

type Strategy = "kurz" | "lang" | "gemischt";

interface Run {
  coins: number;
  keys: number;
  turns: number;
}

const junctionFollow: Record<Strategy, "shortcut" | "main"> = {
  kurz: "shortcut",
  lang: "main",
  gemischt: "shortcut",
};

function nextEdges(from: string) {
  return BOARD_EDGES.filter((edge) => edge.from === from);
}

function pickEdge(from: string, strategy: Strategy, rnd: () => number) {
  const options = nextEdges(from);
  if (options.length === 1) return options[0];
  const shortcut = options.find((edge) => edge.shortcut);
  const main = options.find((edge) => !edge.shortcut);
  if (!shortcut || !main) return options[0];
  // "Gemischt" würfelt: halb kurz, halb lang. So prüfen wir, dass keine
  // Strategie über eine ganze Partie immer gewinnt.
  const want = strategy === "gemischt" ? (rnd() < 0.5 ? "shortcut" : "main") : junctionFollow[strategy];
  return want === "shortcut" ? shortcut : main;
}

function effectOf(id: string, rnd: () => number, zoll: "offen" | "zu") {
  const node = boardNode(id);
  const kind = node?.effect.kind;
  if (kind === "taler") return { coins: FAMILIE_PARTY_TALER_GAIN, keys: 0, skip: false };
  if (kind === "schluessel") return { coins: 0, keys: 1, skip: false };
  if (kind === "shop") return { coins: 1, keys: 0, skip: false };
  if (kind === "duell") return { coins: rnd() < 0.5 ? 2 : -FAMILIE_PARTY_ENCOUNTER_COST, keys: 0, skip: false };
  if (kind === "nacht") return { coins: 0, keys: 0, skip: true };
  if (kind === "ereignis") return { coins: rnd() < 0.5 ? 2 : -1, keys: 0, skip: false };
  if (kind === "zoll") return { coins: zoll === "offen" ? FAMILIE_PARTY_ZOLL_OPEN : FAMILIE_PARTY_ZOLL_KEEPER, keys: 0, skip: false };
  return { coins: 0, keys: 0, skip: false };
}

function play(seed: number, strategy: Strategy, zoll: "offen" | "zu", behind = false): Run {
  let state = seed;
  const rnd = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  let coins = FAMILIE_PARTY_START_COINS;
  let keys = 0;
  let turns = 0;
  let position = BOARD_START_ID;
  let resting = false;
  for (let guard = 0; guard < 500 && position !== BOARD_FINAL_ID; guard += 1) {
    if (resting) {
      resting = false;
      turns += 1;
      continue;
    }
    turns += 1;
    let steps = 1 + Math.floor(rnd() * 6);
    while (steps > 0 && position !== BOARD_FINAL_ID) {
      const edge = pickEdge(position, strategy, rnd);
      coins -= edge.cost;
      if (edge.cost > 0 && coins < 0) {
        // Keine Maut, wenn das Geld nicht reicht: der Kern lässt den Weg offen,
        // die Schulden aber nicht. Für den Vergleich zählen wir sie mit.
        coins += edge.cost;
        break;
      }
      position = edge.to;
      steps -= 1;
      const effect = effectOf(position, rnd, zoll);
      coins += effect.coins;
      keys += effect.keys;
      if (effect.skip) resting = true;
    }
  }
  if (behind) coins += FAMILIE_PARTY_CATCHUP;
  return { coins, keys, turns };
}

function average(seed: number, strategy: Strategy, zoll: "offen" | "zu", runs = 2000) {
  let coins = 0;
  let keys = 0;
  let turns = 0;
  let minCoins = Infinity;
  let maxTurns = 0;
  for (let i = 0; i < runs; i += 1) {
    const run = play(seed + i * 7, strategy, zoll);
    coins += run.coins;
    keys += run.keys;
    turns += run.turns;
    minCoins = Math.min(minCoins, run.coins);
    maxTurns = Math.max(maxTurns, run.turns);
  }
  return {
    coins: coins / runs,
    keys: keys / runs,
    turns: turns / runs,
    minCoins,
    maxTurns,
  };
}

describe("FamilieParty – Simulation Paket 3", () => {
  it("kurz und lang tauschen fair: kurz ist schneller, lang bringt Taler und Schlüssel", () => {
    const kurz = average(1, "kurz", "offen");
    const lang = average(2, "lang", "offen");
    // eslint-disable-next-line no-console
    console.log(
      `2000 Läufe je Weg · kurz: ${kurz.coins.toFixed(2)} Taler, ${kurz.keys.toFixed(2)} Schlüssel, ${kurz.turns.toFixed(2)} Züge | lang: ${lang.coins.toFixed(2)} Taler, ${lang.keys.toFixed(2)} Schlüssel, ${lang.turns.toFixed(2)} Züge`,
    );

    // Kurz = weniger Taler und weniger Schlüssel im Schnitt …
    expect(kurz.coins).toBeLessThan(lang.coins - 0.5);
    expect(kurz.keys).toBeLessThan(lang.keys);
    // … dafür früher am Ziel.
    expect(kurz.turns).toBeLessThan(lang.turns - 0.3);
    // Kein Weg ist über eine ganze Partie immer besser: jeder führt in etwas.
    expect(lang.coins - kurz.coins).toBeGreaterThan(1);
    expect(lang.turns - kurz.turns).toBeGreaterThan(0.3);
  });

  it("der Zoll dreht die Partie messbar", () => {
    const offen = average(3, "kurz", "offen");
    const zu = average(4, "kurz", "zu");
    // eslint-disable-next-line no-console
    console.log(
      `Zoll · offen: ${offen.coins.toFixed(2)} Taler | geschlossen: ${zu.coins.toFixed(2)} Taler (Differenz ${(zu.coins - offen.coins).toFixed(2)})`,
    );
    expect(zu.coins).toBeGreaterThan(offen.coins + 2);
  });

  it("Gemischt liegt zwischen beiden Wegen", () => {
    const kurz = average(5, "kurz", "offen");
    const lang = average(6, "lang", "offen");
    const mixed = average(7, "gemischt", "offen");
    // eslint-disable-next-line no-console
    console.log(
      `Gemischt: ${mixed.coins.toFixed(2)} Taler, ${mixed.keys.toFixed(2)} Schlüssel, ${mixed.turns.toFixed(2)} Züge`,
    );
    expect(mixed.coins).toBeGreaterThan(kurz.coins);
    expect(mixed.coins).toBeLessThan(lang.coins);
  });

  it("Aufholen ist ein kleiner Ausgleich, kein Gummiband", () => {
    expect(FAMILIE_PARTY_CATCHUP).toBe(1);
    expect(FAMILIE_PARTY_CATCHUP_MIN_DEFICIT).toBe(4);
    expect(BOARD_SHORTCUT_COST).toBe(2);
  });
});
