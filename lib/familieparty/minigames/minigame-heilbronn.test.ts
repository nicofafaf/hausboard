import { beforeEach, describe, expect, it } from "vitest";
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { familyMinigameMeta } from "./catalog";
import { FAMILY_MINIGAME_MODULES } from "./games";
import { FAMILY_MINIGAME_IDS } from "./framework";
import {
  familyPartyRecordRows,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "../records";
import { SOLO_GAMES, soloPhone, soloTv, startSoloRun } from "../solo";
import type {
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
} from "./types";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cleo", name: "Cleo" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const ALL = [A, B, C, D];
const EIGENE_IDS = [
  "schleusenwaerter",
  "glockentakt",
  "basstakt",
  "blitzduell",
  "blindstopp",
  "spurfolge",
  "gleichklang",
  "halteband",
  "signalwechsel",
  "saatkorb",
] as FamilyMinigameId[];

const SCENE_GAMES = FAMILY_MINIGAME_ACTIVE_IDS.filter((id) => !id.startsWith("karte-") && !EIGENE_IDS.includes(id));


function start(id: FamilyMinigameId, practice = false) {
  return startFamilyMinigameRun(id, ALL, T, () => 0.37, 1, { practice });
}

function send(run: FamilyMinigameRun, playerId: string, input: FamilyMinigameInput, at: number) {
  return applyFamilyMinigameInput(run, playerId, input, at);
}

describe("FamilieParty – aktive Spiele der Bibliothek", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("behält alle aktiven Module und die alten Module als Rückfall", () => {
    // Runde BE: keine feste Zahl mehr. Die Liste wächst mit der Bibliothek;
    // geprüft wird, dass jedes Angebot ein Modul, einen Metasatz und ein Ziel hat
    // und dass die zehn Spiele mit eigener TV-Bühne dabei sind.
    expect(FAMILY_MINIGAME_ACTIVE_IDS.length).toBeGreaterThanOrEqual(26);
    expect(new Set(FAMILY_MINIGAME_ACTIVE_IDS).size).toBe(FAMILY_MINIGAME_ACTIVE_IDS.length);
    for (const eigen of [
      "schleusenwaerter",
      "glockentakt",
      "basstakt",
      "blitzduell",
      "blindstopp",
      "spurfolge",
      "gleichklang",
      "halteband",
      "signalwechsel",
      "saatkorb",
    ] as const) {
      expect(FAMILY_MINIGAME_ACTIVE_IDS, eigen).toContain(eigen);
    }
    for (const id of FAMILY_MINIGAME_ACTIVE_IDS) {
      expect(FAMILY_MINIGAME_MODULES[id], id).toBeDefined();
      expect(FAMILY_MINIGAME_IDS, id).toContain(id);
      expect(familyMinigameMeta(id).goal.length, id).toBeGreaterThan(20);
    }
    for (const legacy of [
      "blitzreaktion",
      "zahlenjagd",
      "merkfolge",
      "schieber",
      "schaetzen",
      "sortieren",
      "duelltipp",
      "gedaechtniswette",
    ] as const) {
      expect(FAMILY_MINIGAME_MODULES[legacy], legacy).toBeDefined();
    }
  });

  it("startet jedes Spiel mit vier Personen, fester Dauer und eigener Bühne", () => {
    // Die Dauer kommt aus dem Modul selbst; so bleibt der Test bei neuen Spielen gültig.
    for (const id of FAMILY_MINIGAME_ACTIVE_IDS) {
      const w = start(id);
      expect(w.run.players, id).toHaveLength(4);
      expect(w.endsAt - w.countdownEndsAt, id).toBe(FAMILY_MINIGAME_MODULES[id].durationMs);
      const tv = familyMinigameTv(w.run, w.countdownEndsAt + 100);
      if (id.startsWith("karte-")) {
        // Die beiden Neckar-Karten zeigen ihre Aufgabe als Kartenraster,
        // nicht als Heilbronn-Bühne.
        expect(tv.scene, id).toBeFalsy();
      } else if (EIGENE_IDS.includes(id)) {
        // Die zehn Spiele mit eigener Bühne liefern Zellen und Zeilen ohne Szene.
        expect(tv.scene, id).toBeFalsy();
        expect(tv.cells.length, id).toBeGreaterThan(0);
        expect(tv.players, id).toHaveLength(4);
      } else {
        expect(tv.scene, id).not.toBeNull();
        expect(tv.scene!.rows, id).toHaveLength(4);
      }
      const phone = familyMinigamePhone(w.run, A.id, w.countdownEndsAt + 100);
      expect(phone, id).not.toBeNull();
      expect(phone!.gameId, id).toBe(id);
    }
  });

  it("spielt die sechs Bühnen-Spiele mit vier Personen bis zur Auswertung durch", () => {
    for (const id of SCENE_GAMES) {
      const w = start(id);
      const state = w.run.state as unknown as {
        windows: number[];
        beats: { at: number }[];
        playAt: number;
        order: string[][];
      };
      let run = w.run;
      ALL.forEach((player, index) => {
        const at = w.countdownEndsAt + 300 + index * 40;
        if (id === "zweirad-gang") run = send(run, player.id, { kind: "tap" }, Math.max(at, state.windows[0]));
        if (id === "schleuse-waerter") run = send(run, player.id, { kind: "hold" }, at);
        if (id === "glocken-takt") run = send(run, player.id, { kind: "tap" }, state.beats[0].at + index * 20);
        if (id === "boot-parcours") run = send(run, player.id, { kind: index % 2 ? "left" : "right" }, at);
        if (id === "turm-blick") run = send(run, player.id, { kind: "choice", value: state.order[0][index] }, at);
        if (id === "labor-mix") run = send(run, player.id, { kind: "mix", value: 5, index: 5 }, at);
      });
      const evaluation = evaluateFamilyMinigame(run, w.endsAt);
      expect(evaluation.rows, id).toHaveLength(4);
      expect(evaluation.rows.every((row) => row.valid), id).toBe(true);
      for (const player of ALL) expect(evaluation.awards[player.id] ?? 0, `${id} · ${player.name}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("Zweirad-Gang: drei Runden, Abweichung entscheidet, alle bekommen Taler", () => {
    const w = start("zweirad-gang");
    const state = w.run.state as unknown as { windows: number[] };
    let run = w.run;
    for (const window of state.windows) run = send(run, A.id, { kind: "tap" }, window);
    for (const window of state.windows) run = send(run, B.id, { kind: "tap" }, window + 300);
    run = send(run, C.id, { kind: "tap" }, state.windows[0] + 800);
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows).toHaveLength(4);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBeGreaterThanOrEqual(2);
    expect(evaluation.awards[C.id]).toBeGreaterThanOrEqual(2);
    expect(evaluation.awards[D.id]).toBe(2);
    expect(evaluation.solution).toContain("Anna");
  });

  it("Schleusen-Wärter: halten dosiert, darüber kostet, niemand geht leer aus", () => {
    const w = start("schleuse-waerter");
    const state = w.run.state as unknown as { mark: number };
    let run = w.run;
    run = send(run, A.id, { kind: "hold" }, w.countdownEndsAt + 100);
    run = send(run, A.id, { kind: "release" }, w.countdownEndsAt + 4_100);
    run = send(run, B.id, { kind: "hold" }, w.countdownEndsAt + 100);
    run = send(run, B.id, { kind: "release" }, w.countdownEndsAt + 8_100);
    run = send(run, C.id, { kind: "hold" }, w.countdownEndsAt + 100);
    run = send(run, C.id, { kind: "release" }, w.countdownEndsAt + 1_100);
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(state.mark).toBe(68);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.rows.find((row) => row.playerId === B.id)?.label).toContain("darüber");
    expect(evaluation.awards[B.id]).toBeGreaterThanOrEqual(2);
    expect(evaluation.awards[D.id]).toBe(2);
  });

  it("Glocken-Takt: drei Tempi, Treffer und verpasste Schläge zählen", () => {
    const w = start("glocken-takt");
    const state = w.run.state as unknown as { beats: { at: number; tempo: number }[] };
    expect(new Set(state.beats.map((beat) => beat.tempo)).size).toBe(3);
    let run = w.run;
    for (const beat of state.beats) run = send(run, A.id, { kind: "tap" }, beat.at);
    for (const beat of state.beats.slice(0, 10)) run = send(run, B.id, { kind: "tap" }, beat.at + 30);
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("verpasst");
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBeGreaterThanOrEqual(2);
    expect(evaluation.awards[C.id]).toBe(2);
  });

  it("Boot-Parcours: drei Bahnen, Treffer kosten Weg, Tastatur und Tippen gleich", () => {
    const w = start("boot-parcours");
    const state = w.run.state as unknown as { debris: { at: number; lane: number }[] };
    let run = w.run;
    let lane = 1;
    for (const debris of state.debris) {
      if (lane !== debris.lane) continue;
      const target = lane === 0 ? 1 : lane === 1 ? 2 : 1;
      run = send(run, A.id, { kind: target < lane ? "left" : "right" }, debris.at - 120);
      lane = target;
    }
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("0 Berührungen");
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[D.id]).toBe(2);
    const phone = familyMinigamePhone(w.run, A.id, w.countdownEndsAt + 100)!;
    expect(phone.mode).toBe("steer");
  });

  it("Turm-Blick: fünf Runden, vier Bilder, Handy ohne Zielname", () => {
    const w = start("turm-blick");
    const state = w.run.state as unknown as { order: string[][]; playAt: number };
    let run = w.run;
    for (let round = 0; round < 5; round += 1) {
      run = send(run, A.id, { kind: "choice", value: state.order[round][0] }, state.playAt + round * 6_000 + 100);
      run = send(run, B.id, { kind: "choice", value: state.order[round][1] }, state.playAt + round * 6_000 + 100);
    }
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("5 von 5");
    expect(evaluation.awards[D.id]).toBe(2);
    const phone = familyMinigamePhone(run, A.id, state.playAt + 100)!;
    expect(phone.mode).toBe("choice");
    expect(phone.options).toHaveLength(4);
    expect(phone.options?.every((option) => option.image)).toBe(true);
  });

  it("Labor-Mix: vier Aufgaben, zwei Schieber, Abstand entscheidet", () => {
    const w = start("labor-mix");
    const state = w.run.state as unknown as { playAt: number };
    let run = w.run;
    const targets = [
      [7, 3],
      [2, 8],
      [5, 5],
      [9, 1],
    ];
    targets.forEach(([a, b], round) => {
      run = send(run, A.id, { kind: "mix", value: a, index: b }, state.playAt + round * 10_000 + 100);
      run = send(run, B.id, { kind: "mix", value: a! - 1, index: b! }, state.playAt + round * 10_000 + 100);
    });
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("4 genau");
    expect(evaluation.awards[B.id]).toBeGreaterThanOrEqual(2);
    const phone = familyMinigamePhone(w.run, A.id, state.playAt + 100)!;
    expect(phone.mode).toBe("mix");
    expect(phone.mixTarget?.a).toBe(7);
    expect(phone.detail).toContain("Gelb 7");
  });

  it("läuft auch ohne Partie als Einzelspiel", () => {
    expect(SOLO_GAMES.map((game) => game.id)).toEqual([
      "karte-01-hafen-blitz",
      "karte-02-zahlenjagd-campus",
      "karte-03-merkfolge-kilianskirche",
      "karte-04-neckarturm-wie-weit",
      "karte-05-altstadt-wo-war-das",
      "karte-06-rathaus-sortieren",
      "karte-07-stadtgalerie-farbcode",
      "karte-08-neckarsteg-pegel",
      "karte-09-deutschhof-was-passt-nicht",
      "karte-10-wartberg-hoehenblick",
      "karte-11-theresienwiese-lueckenlauf",
      "karte-12-schleuse-torpuzzle",
    ]);
    for (const { id } of SOLO_GAMES) {
      const run = startSoloRun(id, A, T);
      const tv = soloTv(run, run.countdownEndsAt + 100);
      expect(run.players, id).toHaveLength(1);
      expect(soloPhone(run, A.id, run.countdownEndsAt + 100), id).not.toBeNull();
      expect(tv.scene ?? tv.cells, id).toBeTruthy();
    }
  });

  it("Übungsrunden schreiben keinen Rekord und kosten keine Taler", () => {
    for (const id of FAMILY_MINIGAME_ACTIVE_IDS) {
      const w = start(id, true);
      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      const written = writeFamilyPartyRecords({
        gameId: id,
        partyId: "party:uebung",
        at: w.endsAt,
        evaluation,
        practice: true,
      });
      expect(written.newRecordIds, id).toEqual([]);
    }
    expect(familyPartyRecordRows()).toEqual([]);
  });
});
