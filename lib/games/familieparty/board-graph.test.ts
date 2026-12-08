import { describe, expect, it } from "vitest";
import { WORLD_PLACES } from "../world/places";
import { FAMILIE_PARTY_DEFAULT_ROUNDS, FAMILIE_PARTY_START_COINS, roundsForDuration } from "./logic";
import {
  BOARD_EDGES,
  BOARD_EFFECT_LABELS,
  BOARD_FINAL_ID,
  BOARD_GOAL_POSITIONS,
  BOARD_NODES,
  BOARD_QUARTERS,
  BOARD_START_ID,
  boardAdvance,
  boardGoalNode,
  boardIncomingEdges,
  boardIsConnected,
  boardJunctionOptions,
  boardJunctions,
  boardMergeOfJunction,
  boardNode,
  boardNodeAt,
  boardNodeLabel,
  boardNodePosition,
  boardOutgoingEdges,
  boardPlace,
  boardReachableFrom,
  claimBoardGoal,
  nextBoardGoal,
} from "./board-graph";

function steps(from: string, to: string): number {
  const distance = new Map<string, number>([[from, 0]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const edge of boardOutgoingEdges(current)) {
      if (distance.has(edge.to)) continue;
      distance.set(edge.to, (distance.get(current) ?? 0) + 1);
      queue.push(edge.to);
    }
  }
  return distance.get(to) ?? -1;
}

describe("FamilieParty – Weg-Graph", () => {
  it("hat 20 Felder in fünf Vierteln mit vier Feldern je Viertel", () => {
    expect(BOARD_NODES).toHaveLength(20);
    expect(BOARD_QUARTERS).toHaveLength(5);
    for (const quarter of BOARD_QUARTERS) {
      expect(BOARD_NODES.filter((node) => node.quarter === quarter.id)).toHaveLength(4);
    }
    expect(BOARD_NODES.map((node) => node.index)).toEqual([...Array(20).keys()]);
    for (const node of BOARD_NODES) {
      expect(boardNodeAt(node.index)?.id).toBe(node.id);
    }
  });

  it("verweist je Feld auf einen existierenden Ort oder ein benanntes Ereignis", () => {
    for (const node of BOARD_NODES) {
      // Genau ein Anker: Ort oder Ereignis, nie beides und nie keins.
      expect(Boolean(node.placeId)).not.toBe(Boolean(node.event));
      if (node.placeId) {
        expect(WORLD_PLACES.some((place) => place.id === node.placeId)).toBe(true);
      } else {
        expect((node.event ?? "").trim().length).toBeGreaterThan(3);
      }
    }

    const placeNodes = BOARD_NODES.filter((node) => node.placeId);
    expect(placeNodes).toHaveLength(11);
    expect(new Set(placeNodes.map((node) => node.placeId)).size).toBe(11);
    expect(BOARD_NODES.filter((node) => node.event)).toHaveLength(9);

    for (const node of BOARD_NODES) {
      expect(boardNodeLabel(node.id)).not.toBe("Unbekanntes Feld");
      expect(boardNodeLabel(node.id)).not.toBe("Unbekannter Ort");
    }
  });

  it("übernimmt Koordinaten unverändert aus places.json und erfindet keine", () => {
    let withCoordinates = 0;
    for (const node of BOARD_NODES) {
      const position = boardNodePosition(node.id);
      if (!node.placeId) {
        expect(position).toBeNull();
        continue;
      }
      const place = WORLD_PLACES.find((entry) => entry.id === node.placeId);
      expect(place).toBeTruthy();
      if (typeof place?.lat === "number" && typeof place?.lon === "number") {
        expect(position).toEqual({ lat: place.lat, lon: place.lon });
        withCoordinates += 1;
      } else {
        // Weindorf ist pinlos: keine Koordinate statt einer erfundenen.
        expect(position).toBeNull();
      }
    }
    expect(withCoordinates).toBe(10);
  });

  it("ist zusammenhängend, startet am Marktplatz und endet an der Schleuse", () => {
    expect(boardIsConnected()).toBe(true);
    expect(boardReachableFrom(BOARD_START_ID).size).toBe(20);
    expect(boardNode(BOARD_START_ID)?.index).toBe(0);
    expect(BOARD_START_ID).toBe("local-marktplatz");
    for (const node of BOARD_NODES) {
      expect(boardReachableFrom(BOARD_START_ID).has(node.id)).toBe(true);
    }
  });

  it("führt jede Kante vorwärts und lässt keinen Knoten hängen", () => {
    expect(BOARD_EDGES).toHaveLength(21);
    for (const edge of BOARD_EDGES) {
      const from = boardNode(edge.from);
      const to = boardNode(edge.to);
      expect(from).toBeTruthy();
      expect(to).toBeTruthy();
      expect(to!.index).toBeGreaterThan(from!.index);
    }
    for (const node of BOARD_NODES) {
      if (node.id === BOARD_FINAL_ID) {
        expect(boardOutgoingEdges(node.id)).toHaveLength(0);
        continue;
      }
      expect(boardOutgoingEdges(node.id).length).toBeGreaterThan(0);
      if (node.index > 0) expect(boardIncomingEdges(node.id).length).toBeGreaterThan(0);
    }
  });

  it("hat genau zwei Gabelungen mit je zwei gültigen Zielen", () => {
    const junctions = boardJunctions();
    expect(junctions).toHaveLength(2);
    expect(junctions.map((node) => node.id)).toEqual(["local-audi-forum", "local-scala"]);

    for (const junction of junctions) {
      const options = boardJunctionOptions(junction.id);
      expect(options).toHaveLength(2);
      for (const option of options ?? []) {
        expect(boardNode(option.to)).toBeTruthy();
        expect(boardNode(option.to)!.index).toBeGreaterThan(junction.index);
      }
    }
  });

  it("macht die Abkürzung zur Entscheidung statt zum automatischen Sprung", () => {
    for (const junction of BOARD_NODES.filter((node) => node.effect.kind === "gabelung")) {
      const options = boardJunctionOptions(junction.id);
      expect(options).toBeTruthy();
      expect(options!.filter((edge) => edge.shortcut)).toHaveLength(1);

      // Ohne Zielwahl keine Bewegung, an keiner Gabelung.
      expect(() => boardAdvance(junction.id)).toThrow(/Gabelung/);
      expect(() => boardAdvance(junction.id, "local-schleuse-horkheim")).toThrow();

      for (const option of options!) {
        expect(boardAdvance(junction.id, option.to)).toBe(option.to);
        // Die Abkürzung ist eine echte Kante, kein Teleport.
        expect(boardOutgoingEdges(junction.id).some((edge) => edge.to === option.to)).toBe(true);
      }
    }

    // Auf einem normalen Feld gibt es nichts zu wählen.
    expect(boardAdvance("local-museum")).toBe("local-audi-forum");
    expect(() => boardAdvance("local-museum", "local-ballei")).toThrow();
  });

  it("lässt die Abkürzung bis zur Wiedervereinigung wirklich kürzer sein", () => {
    for (const junction of boardJunctions()) {
      const options = boardJunctionOptions(junction.id) ?? [];
      const short = options.find((edge) => edge.shortcut);
      const long = options.find((edge) => !edge.shortcut);
      const merge = boardMergeOfJunction(junction.id);
      expect(short).toBeTruthy();
      expect(long).toBeTruthy();
      expect(merge).toBeTruthy();
      expect(steps(short!.to, merge!)).toBeLessThan(steps(long!.to, merge!));
    }

    expect(boardMergeOfJunction("local-audi-forum")).toBe("local-scheuerberg");
    expect(boardMergeOfJunction("local-scala")).toBe("begegnung-neckar");
    expect(boardMergeOfJunction(BOARD_START_ID)).toBeNull();
  });

  it("setzt Bukowski als einziges Nachtfeld", () => {
    const nightFields = BOARD_NODES.filter((node) => node.effect.kind === "nacht");
    expect(nightFields).toHaveLength(1);
    expect(nightFields[0].id).toBe("local-bukowski");
    expect(nightFields[0].placeId).toBe("local-bukowski");
    expect(boardPlace(nightFields[0].id)?.name).toBe("Bukowski");
  });

  it("setzt die Schleuse Horkheim als Finale ohne ausgehende Kante", () => {
    const finalNode = boardNode(BOARD_FINAL_ID);
    expect(finalNode).toBeTruthy();
    expect(finalNode!.index).toBe(19);
    expect(finalNode!.effect.kind).toBe("finale");
    expect(finalNode!.placeId).toBe("local-schleuse-horkheim");
    expect(boardNodeLabel(BOARD_FINAL_ID)).toBe("Schleuse Horkheim");
    expect(boardOutgoingEdges(BOARD_FINAL_ID)).toHaveLength(0);
  });

  it("lässt das Ziel über sieben Positionen wandern und nach dem Erreichen weiterziehen", () => {
    expect(BOARD_GOAL_POSITIONS).toHaveLength(7);
    expect(new Set(BOARD_GOAL_POSITIONS).size).toBe(7);
    expect(boardGoalNode()).toBe(BOARD_FINAL_ID);

    for (const goal of BOARD_GOAL_POSITIONS) {
      const node = boardNode(goal);
      expect(node).toBeTruthy();
      expect(node!.placeId).toBe(goal);
    }

    let goal = boardGoalNode();
    const visited = [goal];
    for (let step = 0; step < 6; step += 1) {
      goal = nextBoardGoal(goal);
      visited.push(goal);
    }
    expect(new Set(visited).size).toBe(7);
    expect(nextBoardGoal(goal)).toBe(boardGoalNode());

    expect(() => claimBoardGoal(boardGoalNode(), "local-museum")).toThrow();
    const next = claimBoardGoal(boardGoalNode(), boardGoalNode());
    expect(next).toBe(nextBoardGoal(boardGoalNode()));
    expect(next).not.toBe(boardGoalNode());
  });

  it("vergibt die drei Schlüssel genau einmal und sonst keinen", () => {
    const keyFields = BOARD_NODES.filter((node) => node.effect.kind === "schluessel");
    expect(keyFields).toHaveLength(3);
    expect(new Set(keyFields.map((node) => node.effect.key))).toEqual(
      new Set(["haus", "golden", "rostig"]),
    );
    for (const node of BOARD_NODES) {
      if (node.effect.kind === "schluessel") {
        expect(node.effect.key).toBeTruthy();
      } else {
        expect(node.effect.key).toBeUndefined();
      }
    }
  });

  it("gibt jedem Feld genau einen benannten Effekt", () => {
    for (const node of BOARD_NODES) {
      expect(node.effect.kind in BOARD_EFFECT_LABELS).toBe(true);
      expect(BOARD_EFFECT_LABELS[node.effect.kind].length).toBeGreaterThan(3);
    }
    expect(BOARD_NODES.filter((node) => node.effect.kind === "start")).toHaveLength(1);
    expect(BOARD_NODES.filter((node) => node.effect.kind === "gabelung")).toHaveLength(2);
    expect(BOARD_NODES.filter((node) => node.effect.kind === "finale")).toHaveLength(1);
  });

  it("lässt die Rundenlogik unverändert", () => {
    expect(FAMILIE_PARTY_START_COINS).toBe(10);
    expect(FAMILIE_PARTY_DEFAULT_ROUNDS).toBe(7);
    expect([15, 20, 30, 60, 120].map(roundsForDuration)).toEqual([5, 7, 10, 15, 20]);
  });
});
