import { describe, expect, it } from "vitest";
import {
  addPlayer,
  advance,
  applyAction,
  createRoom,
  getClientView,
  mehrheitNoetig,
} from "./engine";
import { erfuelltAlle, zaehleLoesungen } from "./hinweise";
import {
  NULLSTUNDE_DOSSIER_MS,
  NULLSTUNDE_LOCKDOWN_VOTE_MS,
  NULLSTUNDE_REGELN,
  NULLSTUNDE_RICHTIG_BONUS_MS,
  NULLSTUNDE_TRINK_CAP_PER_ROUND,
  NULLSTUNDE_VERBINDUNG_MS,
  NULLSTUNDE_ZUGRIFF_MS,
  type NullstundeHandAktion,
  type NullstundeHandSicht,
  type NullstundeRaum,
  type NullstundeSettings,
  type NullstundeTvAktion,
  type NullstundeTvSicht,
} from "./types";

const T0 = 1_000_000;

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hand(room: NullstundeRaum, spielerId: string, aktion: NullstundeHandAktion, now: number) {
  return applyAction(room, { art: "hand", spielerId }, aktion, now, rngAus(1));
}

function tv(room: NullstundeRaum, aktion: NullstundeTvAktion, now: number, seed = 1) {
  return applyAction(room, { art: "tv", tvId: "tv:test" }, aktion, now, rngAus(seed));
}

function frisch(room: NullstundeRaum, now: number): NullstundeRaum {
  const draft = JSON.parse(JSON.stringify(room)) as NullstundeRaum;
  for (const s of draft.spieler) {
    s.letzteAktionAm = now;
    s.verbunden = true;
  }
  return draft;
}

function starte(anzahl = 4, seed = 7, settings?: Partial<NullstundeSettings>) {
  let room = createRoom("1234", "tv:test", T0);
  for (let i = 0; i < anzahl; i += 1) {
    addPlayer(room, { id: `p${i}`, name: `Spieler ${i}`, istGast: false }, T0);
  }
  if (settings) {
    const res = tv(
      room,
      {
        type: "SET_SETTINGS",
        schwierigkeit: settings.schwierigkeit ?? "STANDARD",
        edition: settings.edition ?? "STANDARD",
      },
      T0,
    );
    expect(res.ok).toBe(true);
    room = res.raum;
  }
  const res = tv(room, { type: "START" }, T0, seed);
  expect(res.ok).toBe(true);
  return res.raum;
}

function insSpiel(room: NullstundeRaum, now: number): NullstundeRaum {
  return advance(frisch(room, now), now);
}

function tvSicht(room: NullstundeRaum, now: number): NullstundeTvSicht {
  return getClientView(room, null, now) as NullstundeTvSicht;
}

function handSicht(room: NullstundeRaum, id: string, now: number): NullstundeHandSicht {
  return getClientView(room, id, now) as NullstundeHandSicht;
}

/** Löst die Abstimmung mit Mehrheit auf den Zielspieler auf (alle außer dem Ziel stimmen). */
function stimmenMehrheit(
  room: NullstundeRaum,
  zielId: string,
  now: number,
): { room: NullstundeRaum; fehler: string[] } {
  let aktuell = frisch(room, now);
  const fehler: string[] = [];
  for (const s of aktuell.spieler) {
    if (s.id === zielId) continue;
    if (aktuell.status === "ENDE" || aktuell.phase === "LOCKDOWN_VOTE" === false) break;
    const res = hand(aktuell, s.id, { type: "VOTE", zielId }, now);
    if (!res.ok && res.fehler) fehler.push(res.fehler);
    aktuell = res.raum;
  }
  return { room: aktuell, fehler };
}

describe("Rollen und Geheimhaltung", () => {
  it("4 Spieler starten: genau ein Saboteur, drei Loyalisten, kein Client sieht fremde Rollen oder Hinweise", () => {
    const room = starte(4, 11);
    const sabotage = room.spieler.filter((s) => s.rolle === "SABOTEUR");
    expect(sabotage).toHaveLength(1);
    expect(room.spieler.filter((s) => s.rolle === "LOYALIST")).toHaveLength(3);
    expect(room.status).toBe("RUNNING");
    expect(room.phase).toBe("DOSSIER_DEAL");
    expect(room.runde).toBe(1);
    expect(sabotage[0].hinweise).toHaveLength(0);
    expect(sabotage[0].auftragId).toBeTruthy();

    const hinweise = room.spieler.flatMap((s) => s.hinweise);
    expect(hinweise.length).toBeGreaterThanOrEqual(3);
    expect(erfuelltAlle(hinweise.map((h) => h.regel), room.geheim!)).toBe(true);
    expect(zaehleLoesungen(hinweise.map((h) => h.regel), 4, 2).anzahl).toBe(1);
    for (const s of room.spieler.filter((x) => x.rolle === "LOYALIST")) {
      expect(s.hinweise.length).toBeGreaterThanOrEqual(1);
    }

    // TV-Sicht: keine Rollen, keine Hinweise, keine Aufträge, kein Protokoll.
    const tvJson = JSON.stringify(tvSicht(room, T0));
    expect(tvJson).not.toContain("SABOTEUR");
    expect(tvJson).not.toContain("LOYALIST");
    expect(tvJson).not.toContain("hinweise");
    expect(tvJson).not.toContain("auftrag");
    expect(tvJson).not.toContain("\"protokoll\":{");
    for (const h of hinweise) {
      expect(tvJson).not.toContain(h.text);
      expect(tvJson).not.toContain(h.textKurz);
    }

    // Jede Handy-Sicht enthält nur die eigene Rolle und die eigenen Hinweise.
    for (const s of room.spieler) {
      const sicht = handSicht(room, s.id, T0);
      expect(sicht.me.rolle).toBe(s.rolle);
      expect(sicht.protokoll).toBeNull();
      const json = JSON.stringify(sicht);
      const eigene = s.hinweise.map((h) => h.textKurz);
      for (const h of hinweise) {
        if (eigene.includes(h.textKurz)) continue;
        expect(json).not.toContain(`"textKurz":${JSON.stringify(h.textKurz)}`);
        expect(json).not.toContain(`"text":${JSON.stringify(h.text)}`);
      }
      if (s.rolle === "LOYALIST") {
        expect(sicht.me.hinweise.map((h) => h.id)).toEqual(s.hinweise.map((h) => h.id));
        expect(sicht.me.auftrag).toBeNull();
      } else {
        expect(sicht.me.hinweise).toHaveLength(0);
        expect(sicht.me.auftrag?.id).toBe(s.auftragId);
        for (const andere of room.spieler.filter((x) => x.id !== s.id)) {
          for (const h of andere.hinweise) expect(json).not.toContain(`"textKurz":${JSON.stringify(h.textKurz)}`);
        }
      }
    }
  });

  it("setzt bei 6 bis 8 Spielern zwei Saboteure mit verschiedenen Aufträgen", () => {
    for (const anzahl of [6, 8]) {
      const room = starte(anzahl, 21 + anzahl);
      const sabotage = room.spieler.filter((s) => s.rolle === "SABOTEUR");
      expect(sabotage).toHaveLength(2);
      expect(sabotage[0].auftragId).not.toBe(sabotage[1].auftragId);
      const alle = room.spieler.flatMap((s) => s.hinweise);
      expect(zaehleLoesungen(alle.map((h) => h.regel), 4, 2).anzahl).toBe(1);
      expect(alle.every((h) => h.textKurz.length <= 46)).toBe(true);
    }
  });

  it("Eskalation: 5 Zylinder, 2:00, 2 Sicherungen und Reihenfolge-Pflicht", () => {
    const room = starte(4, 31, { schwierigkeit: "ESKALATION" });
    expect(room.zylinderAnzahl).toBe(5);
    expect(room.sicherungen).toBe(2);
    expect(room.sicherungenMax).toBe(2);
    expect(room.aufgedeckt).toHaveLength(5);
    expect(room.geheim).toHaveLength(5);
    const alle = room.spieler.flatMap((s) => s.hinweise);
    expect(alle.some((h) => h.typ === "REIHENFOLGE")).toBe(true);
    expect(zaehleLoesungen(alle.map((h) => h.regel), 5, 2).anzahl).toBe(1);
    const nachDossier = advance(frisch(room, T0 + NULLSTUNDE_DOSSIER_MS), T0 + NULLSTUNDE_DOSSIER_MS);
    expect(nachDossier.phase).toBe("TRESOR_ACTIVE");
    expect(nachDossier.deadlineAt).toBe(T0 + NULLSTUNDE_DOSSIER_MS + NULLSTUNDE_REGELN.ESKALATION.dauerMs);
  });

  it("Start-Regeln: 3 bis 8 Spieler, Beitritt nur in der Lobby, Einstellungen nur in der Lobby", () => {
    let room = createRoom("1234", "tv:test", T0);
    addPlayer(room, { id: "p0", name: "A", istGast: false }, T0);
    addPlayer(room, { id: "p1", name: "B", istGast: false }, T0);
    expect(tv(room, { type: "START" }, T0).ok).toBe(false);
    for (let i = 2; i < 8; i += 1) addPlayer(room, { id: `p${i}`, name: `S${i}`, istGast: false }, T0);
    const voll = addPlayer(room, { id: "p8", name: "Zuviel", istGast: false }, T0);
    expect(voll.ok).toBe(false);
    expect(voll.grund).toBe("VOLL");
    const start = tv(room, { type: "START" }, T0, 3);
    expect(start.ok).toBe(true);
    room = start.raum;
    expect(addPlayer(room, { id: "p9", name: "Zuspaet", istGast: false }, T0).grund).toBe("LAEUFT");
    expect(tv(room, { type: "SET_SETTINGS", schwierigkeit: "ESKALATION", edition: "STANDARD" }, T0).ok).toBe(false);
  });
});

describe("Zugriff und Eingabe", () => {
  it("zwei drücken gleichzeitig EINGABE ÜBERNEHMEN: genau einer bekommt den 10-s-Zugriff", () => {
    const room = insSpiel(starte(4, 41), T0 + NULLSTUNDE_DOSSIER_MS);
    const jetzt = T0 + NULLSTUNDE_DOSSIER_MS + 500;
    const a = hand(frisch(room, jetzt), "p0", { type: "CLAIM_INPUT" }, jetzt);
    expect(a.ok).toBe(true);
    const b = hand(a.raum, "p1", { type: "CLAIM_INPUT" }, jetzt);
    expect(b.ok).toBe(false);
    expect(b.code).toBe(409);
    expect(b.fehler).toContain("Jemand anderes");
    expect(a.raum.zugriff?.spielerId).toBe("p0");
    expect(a.raum.zugriff?.bis).toBe(jetzt + NULLSTUNDE_ZUGRIFF_MS);
    const sicht = handSicht(a.raum, "p0", jetzt);
    expect(sicht.me.hatZugriff).toBe(true);
    expect(sicht.me.kannEingeben).toBe(true);
    expect(handSicht(a.raum, "p1", jetzt).me.hatZugriff).toBe(false);
  });

  it("10-s-Timeout: Zugriff verfällt ohne Strafe, danach darf jemand anderes übernehmen", () => {
    const start = insSpiel(starte(4, 42), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 200;
    const a = hand(frisch(start, t), "p0", { type: "CLAIM_INPUT" }, t);
    expect(a.ok).toBe(true);
    const abgelaufen = advance(frisch(a.raum, t + NULLSTUNDE_ZUGRIFF_MS), t + NULLSTUNDE_ZUGRIFF_MS);
    expect(abgelaufen.zugriff).toBeNull();
    expect(abgelaufen.sicherungen).toBe(a.raum.sicherungen);
    expect(abgelaufen.eingaben).toHaveLength(0);
    const b = hand(frisch(abgelaufen, t + NULLSTUNDE_ZUGRIFF_MS + 100), "p2", { type: "CLAIM_INPUT" }, t + NULLSTUNDE_ZUGRIFF_MS + 100);
    expect(b.ok).toBe(true);
    expect(b.raum.zugriff?.spielerId).toBe("p2");
  });

  it("richtige Ziffer: Zylinder aufgedeckt, +15 s, Messing-Licht, Zugriff frei", () => {
    const start = insSpiel(starte(4, 43), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const a = hand(frisch(start, t), "p0", { type: "CLAIM_INPUT" }, t);
    const richtig = hand(a.raum, "p0", { type: "ENTER_DIGIT", ziffer: a.raum.geheim![0] }, t + 2000);
    expect(richtig.ok).toBe(true);
    expect(richtig.raum.aufgedeckt[0]).toBe(richtig.raum.geheim![0]);
    expect(richtig.raum.zylinderAufgedeckt).toBe(1);
    expect(richtig.raum.sicherungen).toBe(3);
    expect(richtig.raum.deadlineAt).toBe(a.raum.deadlineAt + NULLSTUNDE_RICHTIG_BONUS_MS);
    expect(richtig.raum.bonusMs).toBe(NULLSTUNDE_RICHTIG_BONUS_MS);
    expect(richtig.raum.zugriff).toBeNull();
    const sicht = tvSicht(richtig.raum, t + 2000);
    expect(sicht.wirkung?.art).toBe("RICHTIG");
    expect(sicht.aufgedeckt[0]).toBe(richtig.raum.geheim![0]);
    expect(sicht.zylinderAufgedeckt).toBe(1);
  });

  it("falsche Ziffer: eine Sicherung weniger, Alarm, Protokolleintrag erst im PROTOKOLL_REVEAL", () => {
    const start = insSpiel(starte(4, 44), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const a = hand(frisch(start, t), "p0", { type: "CLAIM_INPUT" }, t);
    const falsch = (a.raum.geheim![0] + 1) % 10;
    const res = hand(a.raum, "p0", { type: "ENTER_DIGIT", ziffer: falsch }, t + 1500);
    expect(res.ok).toBe(true);
    expect(res.raum.sicherungen).toBe(2);
    expect(res.raum.zylinderAufgedeckt).toBe(0);
    expect(res.raum.aufgedeckt.every((x) => x === null)).toBe(true);
    expect(res.raum.status).toBe("RUNNING");
    expect(res.raum.protokoll).toBeNull();

    // Der TV sieht Alarm und eine Sicherung weniger, aber keinen Eintrag und keine Ziffer.
    const tvSichtJetzt = tvSicht(res.raum, t + 1500);
    expect(tvSichtJetzt.sicherungen).toBe(2);
    expect(tvSichtJetzt.wirkung?.art).toBe("FALSCH");
    expect(tvSichtJetzt.protokoll).toBeNull();
    expect(JSON.stringify(tvSichtJetzt)).not.toContain("eingaben");
    expect(JSON.stringify(tvSichtJetzt)).not.toContain(`\"ziffer\":${falsch}`);

    // Handy-Sicht des Eingebenden: eigene Eingabe ist auch dort noch nicht als Liste sichtbar.
    expect(JSON.stringify(handSicht(res.raum, "p0", t + 1500))).not.toContain("\"eingaben\"");

    // Erst das Protokoll nach Rundenende nennt Zeit, Name und Ziffer.
    const ende = hand(frisch(res.raum, t + 2000), "p1", { type: "CLAIM_INPUT" }, t + 2000);
    const ende2 = hand(ende.raum, "p1", { type: "TRIGGER_LOCKDOWN" }, t + 3000);
    const ziel = ende2.raum.spieler.find((s) => s.rolle === "SABOTEUR")!.id;
    const abgestimmt = stimmenMehrheit(ende2.raum, ziel, t + 3500);
    expect(abgestimmt.room.status).toBe("ENDE");
    const protokoll = tvSicht(abgestimmt.room, t + 3500).protokoll!;
    expect(protokoll.eingaben).toHaveLength(1);
    expect(protokoll.eingaben[0]).toMatchObject({ spielerId: "p0", name: "Spieler 0", ziffer: falsch, richtig: false, zylinder: 0, sicherungenDanach: 2 });
    expect(protokoll.eingaben[0].bei).toBe(t + 1500);
  });

  it("alle Zylinder richtig: LOYALISTEN_SIEG mit vollem Protokoll; Code wird erst dann enthüllt", () => {
    let room = insSpiel(starte(4, 45), T0 + NULLSTUNDE_DOSSIER_MS);
    let t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    for (let stelle = 0; stelle < 4; stelle += 1) {
      room = frisch(room, t);
      const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, t);
      expect(claim.ok).toBe(true);
      const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: claim.raum.geheim![stelle] }, t + 1000);
      expect(res.ok).toBe(true);
      room = res.raum;
      t += 2000;
    }
    expect(room.status).toBe("ENDE");
    expect(room.phase).toBe("PROTOKOLL_REVEAL");
    const sicht = tvSicht(room, t);
    expect(sicht.protokoll?.ausgang).toBe("LOYALISTEN_SIEG");
    expect(sicht.protokoll?.grund).toBe("TRESOR_OFFEN");
    expect(sicht.protokoll?.code).toEqual(room.geheim);
    expect(sicht.protokoll?.eingaben).toHaveLength(4);
    expect(sicht.protokoll?.bonusMs).toBe(4 * NULLSTUNDE_RICHTIG_BONUS_MS);
  });

  it("alle Sicherungen durch falsche Ziffern verbraucht: Tresor explodiert, Saboteur-Sieg", () => {
    let room = insSpiel(starte(4, 46), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    for (let versuch = 0; versuch < 3; versuch += 1) {
      room = frisch(room, t);
      const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, t);
      const falsch = (claim.raum.geheim![0] + 3 + versuch) % 10;
      const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: falsch }, t + 500);
      expect(res.ok).toBe(true);
      room = res.raum;
    }
    expect(room.status).toBe("ENDE");
    expect(room.sicherungen).toBe(0);
    const sicht = tvSicht(room, t + 500);
    expect(sicht.protokoll?.ausgang).toBe("SABOTEUR_SIEG");
    expect(sicht.protokoll?.grund).toBe("TRESOR_EXPLODIERT");
    expect(sicht.protokoll?.eingaben).toHaveLength(3);
  });

  it("eine zweite Ziffer desselben Inhabers wird abgelehnt; actionId macht Wiederholungen idempotent", () => {
    const start = insSpiel(starte(4, 47), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const a = hand(frisch(start, t), "p0", { type: "CLAIM_INPUT", actionId: "claim-1" }, t);
    expect(a.ok).toBe(true);
    const nochmal = hand(a.raum, "p0", { type: "CLAIM_INPUT", actionId: "claim-1" }, t + 10);
    expect(nochmal.ok).toBe(true);
    expect(nochmal.raum.zugriff?.spielerId).toBe("p0");
    const richtig = a.raum.geheim![0];
    const erste = hand(a.raum, "p0", { type: "ENTER_DIGIT", ziffer: richtig, actionId: "dig-1" }, t + 200);
    expect(erste.ok).toBe(true);
    const zweite = hand(erste.raum, "p0", { type: "ENTER_DIGIT", ziffer: (richtig + 1) % 10, actionId: "dig-2" }, t + 200);
    expect(zweite.ok).toBe(false);
    expect(zweite.code).toBe(409);
    expect(zweite.raum.sicherungen).toBe(3);
    expect(zweite.raum.zylinderAufgedeckt).toBe(1);
    // Wiederholung der ersten Aktion ändert nichts.
    const wieder = hand(zweite.raum, "p0", { type: "ENTER_DIGIT", ziffer: richtig, actionId: "dig-1" }, t + 300);
    expect(wieder.ok).toBe(true);
    expect(wieder.raum.zylinderAufgedeckt).toBe(1);
    expect(wieder.raum.eingaben).toHaveLength(1);
    // Ziffern außerhalb 0–9 werden abgelehnt.
    expect(hand(frisch(zweite.raum, t + 400), "p1", { type: "ENTER_DIGIT", ziffer: 10 }, t + 400).code).toBe(400);
  });
});

describe("Lockdown-Abstimmung", () => {
  const setup = (seed = 51) => {
    const room = insSpiel(starte(4, seed), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 5000;
    return { room: frisch(room, t), t };
  };

  it("friert den Timer ein und ist einmal pro Spieler", () => {
    const { room, t } = setup();
    const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, t);
    expect(claim.ok).toBe(true);
    const restVorher = claim.raum.deadlineAt - (t + 1000);
    const aus = hand(claim.raum, "p1", { type: "TRIGGER_LOCKDOWN" }, t + 1000);
    expect(aus.ok).toBe(true);
    expect(aus.raum.phase).toBe("LOCKDOWN_VOTE");
    expect(aus.raum.zugriff).toBeNull();
    expect(aus.raum.eingefrorenRestMs).toBe(restVorher);
    expect(aus.raum.lockdown?.endetAt).toBe(t + 1000 + NULLSTUNDE_LOCKDOWN_VOTE_MS);
    expect(aus.raum.spieler.find((s) => s.id === "p1")?.lockdownsUebrig).toBe(0);

    // Während der Abstimmung läuft der Tresor-Timer nicht ab.
    const spaeter = advance(frisch(aus.raum, t + 20_000), t + 20_000);
    expect(spaeter.phase).toBe("LOCKDOWN_VOTE");
    expect(spaeter.status).toBe("RUNNING");

    // Zweiter Lockdown desselben Spielers: abgelehnt.
    const nochmal = hand(frisch(aus.raum, t + 2000), "p1", { type: "TRIGGER_LOCKDOWN" }, t + 2000);
    expect(nochmal.ok).toBe(false);
    expect(nochmal.fehler).toContain("verbraucht");
  });

  it("Mehrheit auf den echten Saboteur: Runde endet sofort mit LOYALISTEN_SIEG und Protokoll", () => {
    const { room, t } = setup(52);
    const aus = hand(room, "p0", { type: "TRIGGER_LOCKDOWN" }, t);
    const saboteur = aus.raum.spieler.find((s) => s.rolle === "SABOTEUR")!.id;
    const loyalisten = aus.raum.spieler.filter((s) => s.rolle === "LOYALIST").map((s) => s.id);
    // Drei Loyalisten stimmen für den Saboteur; schon die dritte Stimme beendet sofort.
    const stimme1 = hand(aus.raum, loyalisten[0], { type: "VOTE", zielId: saboteur }, t + 1000);
    expect(stimme1.raum.phase).toBe("LOCKDOWN_VOTE");
    const stimme2 = hand(stimme1.raum, loyalisten[1], { type: "VOTE", zielId: saboteur }, t + 2000);
    expect(stimme2.raum.phase).toBe("LOCKDOWN_VOTE");
    expect(stimme2.raum.lockdown?.ergebnis).toBeNull();
    const stimme3 = hand(stimme2.raum, loyalisten[2], { type: "VOTE", zielId: saboteur }, t + 3000);
    expect(stimme3.ok).toBe(true);
    expect(stimme3.raum.status).toBe("ENDE");
    expect(stimme3.raum.phase).toBe("PROTOKOLL_REVEAL");
    const protokoll = tvSicht(stimme3.raum, t + 3000).protokoll!;
    expect(protokoll.ausgang).toBe("LOYALISTEN_SIEG");
    expect(protokoll.grund).toBe("SABOTEUR_ENTLARVT");
    expect(protokoll.lockdowns).toHaveLength(1);
    expect(protokoll.lockdowns[0].ausgeloestVon).toBe("p0");
    expect(protokoll.lockdowns[0].ergebnis).toMatchObject({ art: "ENTLARVT", zielId: saboteur, ja: 3 });
    expect(protokoll.lockdowns[0].stimmen.map((s) => s.zielId)).toEqual([saboteur, saboteur, saboteur]);
    expect(protokoll.rollen.find((r) => r.spielerId === saboteur)?.rolle).toBe("SABOTEUR");
    // Vorher sah der TV nichts vom Protokoll.
    expect(tvSicht(aus.raum, t + 500).protokoll).toBeNull();
  });

  it("Mehrheit auf einen Unschuldigen: gesperrt, Timer läuft weiter, kein Eingaberecht mehr", () => {
    const { room, t } = setup(53);
    const aus = hand(room, "p0", { type: "TRIGGER_LOCKDOWN" }, t);
    const saboteur = aus.raum.spieler.find((s) => s.rolle === "SABOTEUR")!.id;
    const unschuldig = aus.raum.spieler.find((s) => s.rolle === "LOYALIST" && s.id !== "p0")!;
    const rest = aus.raum.eingefrorenRestMs;
    const ergebnis = stimmenMehrheit(aus.raum, unschuldig.id, t + 2000);
    expect(ergebnis.room.status).toBe("RUNNING");
    expect(ergebnis.room.phase).toBe("TRESOR_ACTIVE");
    expect(ergebnis.room.deadlineAt).toBe(t + 2000 + rest);
    const gesperrt = ergebnis.room.spieler.find((s) => s.id === unschuldig.id)!;
    expect(gesperrt.gesperrt).toBe(true);
    expect(gesperrt.rolle).toBe("LOYALIST");
    const protokollStand = ergebnis.room.lockdowns[0];
    expect(protokollStand.ergebnis).toMatchObject({ art: "GESPERRT", zielId: unschuldig.id });
    // Mindestens der Saboteur hat mitgestimmt (alle außer dem Ziel).
    expect(protokollStand.stimmen.some((s) => s.waehlerId === saboteur)).toBe(true);
    // Der TV sieht die Sperre.
    const tvJetzt = tvSicht(ergebnis.room, t + 2000);
    expect(tvJetzt.spieler.find((s) => s.id === unschuldig.id)?.gesperrt).toBe(true);
    expect(tvJetzt.wirkung?.art).toBe("LOCKDOWN_ENDE");
    // Gesperrter kann nicht übernehmen, aber weiter Lockdown auslösen.
    const claim = hand(frisch(ergebnis.room, t + 2500), unschuldig.id, { type: "CLAIM_INPUT" }, t + 2500);
    expect(claim.ok).toBe(false);
    expect(claim.fehler).toContain("gesperrt");
    expect(handSicht(ergebnis.room, unschuldig.id, t + 2500).me.kannZugriffUebernehmen).toBe(false);
    expect(handSicht(ergebnis.room, unschuldig.id, t + 2500).me.gesperrt).toBe(true);
  });

  it("Gleichstand und fehlende Mehrheit sperren niemanden; die Abstimmung läuft nach 30 s ab", () => {
    const { room, t } = setup(54);
    const aus = hand(room, "p0", { type: "TRIGGER_LOCKDOWN" }, t);
    const rest = aus.raum.eingefrorenRestMs;
    const [a, b, c, d] = ["p0", "p1", "p2", "p3"];
    // Vier Spieler, je zwei Stimmen für p2 und p3 → Gleichstand, keine Mehrheit.
    // Keiner stimmt für sich selbst: p0→p2, p3→p2, p2→p3, p1→p3.
    let r = hand(aus.raum, a, { type: "VOTE", zielId: c }, t + 500).raum;
    r = hand(r, d, { type: "VOTE", zielId: c }, t + 600).raum;
    expect(r.phase).toBe("LOCKDOWN_VOTE");
    r = hand(r, c, { type: "VOTE", zielId: d }, t + 700).raum;
    r = hand(r, b, { type: "VOTE", zielId: d }, t + 800).raum;
    expect(r.status).toBe("RUNNING");
    expect(r.phase).toBe("TRESOR_ACTIVE");
    expect(r.lockdowns[0].ergebnis).toMatchObject({ art: "GLEICHSTAND", ja: 2 });
    expect(r.spieler.every((s) => !s.gesperrt)).toBe(true);
    expect(r.deadlineAt).toBe(t + 800 + rest);
    // Doppelte Stimme wird abgelehnt.
    expect(mehrheitNoetig(4)).toBe(3);

    // Nur eine Stimme, dann Zeitablauf der Abstimmung → KEINE_MEHRHEIT.
    const { room: room2, t: t2 } = setup(55);
    const aus2 = hand(room2, "p0", { type: "TRIGGER_LOCKDOWN" }, t2);
    const einer = hand(frisch(aus2.raum, t2 + 1000), "p1", { type: "VOTE", zielId: "p2" }, t2 + 1000);
    expect(einer.raum.phase).toBe("LOCKDOWN_VOTE");
    const doppelt = hand(frisch(einer.raum, t2 + 2000), "p1", { type: "VOTE", zielId: "p3" }, t2 + 2000);
    expect(doppelt.ok).toBe(false);
    expect(doppelt.fehler).toContain("schon abgestimmt");
    const abgelaufen = advance(frisch(einer.raum, t2 + NULLSTUNDE_LOCKDOWN_VOTE_MS + 10), t2 + NULLSTUNDE_LOCKDOWN_VOTE_MS + 10);
    expect(abgelaufen.phase).toBe("TRESOR_ACTIVE");
    expect(abgelaufen.status).toBe("RUNNING");
    expect(abgelaufen.lockdowns[0].ergebnis).toMatchObject({ art: "KEINE_MEHRHEIT" });
    expect(abgelaufen.spieler.every((s) => !s.gesperrt)).toBe(true);
    // Selbststimme ist verboten.
    const { room: room3, t: t3 } = setup(56);
    const aus3 = hand(room3, "p0", { type: "TRIGGER_LOCKDOWN" }, t3);
    expect(hand(aus3.raum, "p1", { type: "VOTE", zielId: "p1" }, t3 + 500).ok).toBe(false);
  });
});

describe("Sonderfälle und Trink-Edition", () => {
  it("letzte Sicherung bei 0:00: eine Aktion genau auf der Frist zählt noch; erst danach gewinnt die Zeit", () => {
    let room = insSpiel(starte(4, 61), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    // Zwei Sicherungen verbrauchen.
    for (let versuch = 0; versuch < 2; versuch += 1) {
      room = frisch(room, t + versuch * 1000);
      const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, t + versuch * 1000);
      const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: (claim.raum.geheim![0] + 5 + versuch) % 10 }, t + versuch * 1000 + 100);
      room = res.raum;
    }
    expect(room.sicherungen).toBe(1);
    const frist = room.deadlineAt;
    // Noch keine Zeitablauf-Wirkung, solange now <= deadline.
    const knapp = advance(frisch(room, frist), frist);
    expect(knapp.status).toBe("RUNNING");
    const claim = hand(knapp, "p1", { type: "CLAIM_INPUT" }, frist);
    expect(claim.ok).toBe(true);
    const knall = hand(claim.raum, "p1", { type: "ENTER_DIGIT", ziffer: (claim.raum.geheim![0] + 7) % 10 }, frist);
    expect(knall.ok).toBe(true);
    expect(knall.raum.status).toBe("ENDE");
    expect(knall.raum.sicherungen).toBe(0);
    expect(knall.raum.protokoll?.grund).toBe("TRESOR_EXPLODIERT");

    // Variante: eine Millisekunde nach der Frist → Zeit abgelaufen.
    const zuSpaet = advance(frisch(room, frist + 1), frist + 1);
    expect(zuSpaet.status).toBe("ENDE");
    expect(zuSpaet.protokoll?.grund).toBe("ZEIT_ABGELAUFEN");
    expect(zuSpaet.protokoll?.ausgang).toBe("SABOTEUR_SIEG");
    expect(zuSpaet.sicherungen).toBe(1);
  });

  it("richtige letzte Ziffer genau auf 0:00 gewinnt für die Loyalisten", () => {
    let room = insSpiel(starte(4, 62), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 500;
    for (let stelle = 0; stelle < 3; stelle += 1) {
      room = frisch(room, t + stelle * 1000);
      const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, t + stelle * 1000);
      const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: claim.raum.geheim![stelle] }, t + stelle * 1000 + 100);
      room = res.raum;
    }
    expect(room.zylinderAufgedeckt).toBe(3);
    const frist = room.deadlineAt;
    room = frisch(room, frist);
    const claim = hand(room, "p0", { type: "CLAIM_INPUT" }, frist);
    const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: claim.raum.geheim![3] }, frist);
    expect(res.raum.status).toBe("ENDE");
    expect(res.raum.protokoll?.ausgang).toBe("LOYALISTEN_SIEG");
    expect(res.raum.protokoll?.grund).toBe("TRESOR_OFFEN");
  });

  it("Verbindungsabbruch eines Hinweis-Trägers: Hinweise gehen still an einen verbundenen Loyalisten, nie an den TV", () => {
    const start = starte(5, 63);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const basis = frisch(insSpiel(start, T0 + NULLSTUNDE_DOSSIER_MS), t);
    const traeger = basis.spieler.find((s) => s.rolle === "LOYALIST" && s.hinweise.length > 0)!;
    const seine = traeger.hinweise.map((h) => h.textKurz);
    expect(seine.length).toBeGreaterThan(0);
    // Träger bleibt still, alle anderen melden sich.
    const draft = JSON.parse(JSON.stringify(basis)) as NullstundeRaum;
    for (const s of draft.spieler) if (s.id !== traeger.id) s.letzteAktionAm = t;
    draft.spieler.find((s) => s.id === traeger.id)!.letzteAktionAm = t - NULLSTUNDE_VERBINDUNG_MS - 5;
    const nachher = advance(draft, t);
    const traegerNachher = nachher.spieler.find((s) => s.id === traeger.id)!;
    expect(traegerNachher.verbunden).toBe(false);
    expect(traegerNachher.hinweise).toHaveLength(0);
    const empfaenger = nachher.spieler.filter((s) => s.id !== traeger.id && s.verbunden);
    const mitHinweisen = empfaenger.filter((s) => s.hinweise.some((h) => seine.includes(h.textKurz)));
    expect(mitHinweisen.length).toBe(1);
    expect(mitHinweisen[0].rolle).toBe("LOYALIST");
    const alle = nachher.spieler.flatMap((s) => s.hinweise);
    expect(zaehleLoesungen(alle.map((h) => h.regel), 4, 2).anzahl).toBe(1);
    const tvJson = JSON.stringify(tvSicht(nachher, t));
    for (const text of seine) expect(tvJson).not.toContain(text);
    expect(nachher.hinweisWeitergaben).toHaveLength(1);
    expect(nachher.hinweisWeitergaben[0].vonId).toBe(traeger.id);
    expect(nachher.hinweisWeitergaben[0].anId).toBe(mitHinweisen[0].id);
  });

  it("Verbindungsabbruch des Zugriff-Inhabers gibt den Zugriff sofort frei", () => {
    const start = insSpiel(starte(4, 64), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const claim = hand(frisch(start, t), "p0", { type: "CLAIM_INPUT" }, t);
    const draft = JSON.parse(JSON.stringify(claim.raum)) as NullstundeRaum;
    for (const s of draft.spieler) s.letzteAktionAm = t;
    draft.spieler.find((s) => s.id === "p0")!.letzteAktionAm = t - NULLSTUNDE_VERBINDUNG_MS - 1;
    const nachher = advance(draft, t);
    expect(nachher.zugriff).toBeNull();
    expect(nachher.spieler.find((s) => s.id === "p0")?.verbunden).toBe(false);
    const weiter = hand(frisch(nachher, t + 50), "p2", { type: "CLAIM_INPUT" }, t + 50);
    expect(weiter.ok).toBe(true);
  });

  it("Trink-Edition: falsche Ziffer 2, entlarvter Saboteur 4, Saboteur-Sieg 3 für alle Loyalisten, falsch Gestimmte 2, Obergrenze 10", () => {
    // (a) Falsche Ziffer 2 für den Eingebenden.
    let room = insSpiel(starte(4, 65, { edition: "TRINK" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    let claim = hand(frisch(room, t), "p0", { type: "CLAIM_INPUT" }, t);
    let res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: (claim.raum.geheim![0] + 1) % 10 }, t + 500);
    room = res.raum;
    expect(room.spieler.find((s) => s.id === "p0")?.schluckeRunde).toBe(2);
    expect(room.spieler.find((s) => s.id === "p1")?.schluckeRunde).toBe(0);

    // (b) Ungerechte Sperre: alle, die für den Unschuldigen stimmten, trinken 2.
    const lockdown = hand(frisch(room, t + 1000), "p0", { type: "TRIGGER_LOCKDOWN" }, t + 1000);
    const ziel = lockdown.raum.spieler.find((s) => s.rolle === "LOYALIST" && s.id !== "p0")!;
    const vorher = new Map(lockdown.raum.spieler.map((s) => [s.id, s.schluckeRunde]));
    const gewaehlt = stimmenMehrheit(lockdown.raum, ziel.id, t + 2000);
    expect(gewaehlt.room.status).toBe("RUNNING");
    for (const s of gewaehlt.room.spieler) {
      const delta = (s.schluckeRunde ?? 0) - (vorher.get(s.id) ?? 0);
      if (s.id === ziel.id) expect(delta).toBe(0);
      else expect(delta).toBe(2);
    }

    // (c) Saboteur-Sieg: +3 für alle Loyalisten.
    let r2 = insSpiel(starte(4, 66, { edition: "TRINK" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t2 = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    for (let i = 0; i < 3; i += 1) {
      r2 = frisch(r2, t2 + i * 1000);
      const c = hand(r2, "p0", { type: "CLAIM_INPUT" }, t2 + i * 1000);
      const d = hand(c.raum, "p0", { type: "ENTER_DIGIT", ziffer: (c.raum.geheim![0] + 2 + i) % 10 }, t2 + i * 1000 + 100);
      r2 = d.raum;
    }
    expect(r2.status).toBe("ENDE");
    for (const s of r2.spieler) {
      if (s.rolle === "LOYALIST") expect(s.schluckeRunde).toBeGreaterThanOrEqual(s.id === "p0" ? 9 : 3);
    }

    // (d) Entlarvter Saboteur: 4 Schlucke.
    const r3 = insSpiel(starte(4, 67, { edition: "TRINK" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t3 = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const aus = hand(frisch(r3, t3), "p0", { type: "TRIGGER_LOCKDOWN" }, t3);
    const sab = aus.raum.spieler.find((s) => s.rolle === "SABOTEUR")!.id;
    const ende = stimmenMehrheit(aus.raum, sab, t3 + 1000);
    expect(ende.room.status).toBe("ENDE");
    expect(ende.room.spieler.find((s) => s.id === sab)?.schluckeRunde).toBe(4);
    const trink = tvSicht(ende.room, t3 + 1000).protokoll!.trink;
    expect(trink.find((x) => x.spielerId === sab)?.summe).toBe(4);
    expect(trink.find((x) => x.spielerId === sab)?.posten[0].grund).toBe("ENTLARVTER_SABOTEUR");

    // (e) Obergrenze: 10 Schlucke je Spieler und Runde, Rest wird gedeckelt vermerkt.
    let r4 = insSpiel(starte(4, 68, { edition: "TRINK" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t4 = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    let zeit = t4;
    r4 = frisch(r4, zeit);
    const lk = hand(r4, "p1", { type: "TRIGGER_LOCKDOWN" }, zeit);
    const unschuldig = lk.raum.spieler.find((s) => s.rolle === "LOYALIST" && s.id === "p2")!;
    r4 = stimmenMehrheit(lk.raum, unschuldig.id, zeit + 100).room;
    zeit += 200;
    // p0 stimmte falsch (2) und gibt nun drei falsche Ziffern ein (je 2).
    for (let i = 0; i < 3; i += 1) {
      r4 = frisch(r4, zeit);
      const c = hand(r4, "p0", { type: "CLAIM_INPUT" }, zeit);
      const d = hand(c.raum, "p0", { type: "ENTER_DIGIT", ziffer: (c.raum.geheim![0] + 4 + i) % 10 }, zeit + 100);
      expect(d.ok).toBe(true);
      r4 = d.raum;
      zeit += 500;
    }
    expect(r4.status).toBe("ENDE");
    const p0 = r4.spieler.find((s) => s.id === "p0")!;
    expect(p0.schluckeRunde).toBe(NULLSTUNDE_TRINK_CAP_PER_ROUND);
    expect(p0.schluckeGesamt).toBe(NULLSTUNDE_TRINK_CAP_PER_ROUND);
    const posten = r4.trinkPosten.filter((p) => p.spielerId === "p0");
    expect(posten.reduce((summe, p) => summe + p.gedeckelt, 0)).toBe(1);
    expect(posten.reduce((summe, p) => summe + p.menge, 0)).toBe(11);
  });

  it("Standard-Edition bucht keine Schlucke", () => {
    const room = insSpiel(starte(4, 69, { edition: "STANDARD" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    const claim = hand(frisch(room, t), "p0", { type: "CLAIM_INPUT" }, t);
    const res = hand(claim.raum, "p0", { type: "ENTER_DIGIT", ziffer: (claim.raum.geheim![0] + 1) % 10 }, t + 200);
    expect(res.raum.spieler.every((s) => s.schluckeRunde === 0 && s.schluckeGesamt === 0)).toBe(true);
    expect(res.raum.trinkPosten).toHaveLength(0);
  });

  it("NOCHMAL: neue Rollen, neuer Code, Sicherungen voll, Schluck-Gesamt bleibt, Protokoll weg", () => {
    let room = insSpiel(starte(5, 70, { edition: "TRINK" }), T0 + NULLSTUNDE_DOSSIER_MS);
    const t = T0 + NULLSTUNDE_DOSSIER_MS + 1000;
    for (let i = 0; i < 3; i += 1) {
      room = frisch(room, t + i * 1000);
      const c = hand(room, "p0", { type: "CLAIM_INPUT" }, t + i * 1000);
      const d = hand(c.raum, "p0", { type: "ENTER_DIGIT", ziffer: (c.raum.geheim![0] + 6 + i) % 10 }, t + i * 1000 + 100);
      room = d.raum;
    }
    expect(room.status).toBe("ENDE");
    const schluckeVorher = room.spieler.map((s) => s.schluckeGesamt);
    expect(schluckeVorher.some((x) => x > 0)).toBe(true);
    expect(tv(room, { type: "NOCHMAL" }, t + 5000, 99).ok).toBe(true);
    const neu = tv(room, { type: "NOCHMAL" }, t + 5000, 99).raum;
    expect(neu.status).toBe("RUNNING");
    expect(neu.phase).toBe("DOSSIER_DEAL");
    expect(neu.runde).toBe(2);
    expect(neu.sicherungen).toBe(neu.sicherungenMax);
    expect(neu.eingaben).toHaveLength(0);
    expect(neu.protokoll).toBeNull();
    expect(neu.zylinderAufgedeckt).toBe(0);
    expect(neu.spieler.map((s) => s.schluckeGesamt)).toEqual(schluckeVorher);
    expect(neu.spieler.every((s) => s.schluckeRunde === 0 && !s.gesperrt && s.lockdownsUebrig === 1)).toBe(true);
    expect(neu.spieler.filter((s) => s.rolle === "SABOTEUR")).toHaveLength(1);
    const alle = neu.spieler.flatMap((s) => s.hinweise);
    expect(erfuelltAlle(alle.map((h) => h.regel), neu.geheim!)).toBe(true);
    expect(zaehleLoesungen(alle.map((h) => h.regel), 4, 2).anzahl).toBe(1);
    // Vor dem Protokoll ist NOCHMAL gesperrt.
    expect(tv(neu, { type: "NOCHMAL" }, t + 6000).ok).toBe(false);
  });

  it("TV-Aktionen eines fremden Fernsehers werden abgelehnt", () => {
    const room = starte(4, 71);
    const fremd = applyAction(room, { art: "tv", tvId: "tv:anderer" }, { type: "NOCHMAL" }, T0 + 20_000, rngAus(1));
    expect(fremd.ok).toBe(false);
    expect(fremd.code).toBe(403);
    const fremdHand = applyAction(
      room,
      { art: "hand", spielerId: "p:niemand" },
      { type: "CLAIM_INPUT" },
      T0 + 20_000,
      rngAus(1),
    );
    expect(fremdHand.ok).toBe(false);
    expect(fremdHand.code).toBe(403);
  });
});
