"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { KARTEN_LABEL, KARTEN_TEXT, MISSION_LABEL, MISSION_TEXT } from "@/lib/kopfgeld/content";
import { FELD_LABEL, aktVonFeld } from "@/lib/kopfgeld/felder";
import type {
  BankRisiko,
  DuellSicht,
  KartenOption,
  KopfgeldAktion,
  KopfgeldHandSicht,
  KopfgeldPhase,
  MissionFortschritt,
  SabotageKarte,
} from "@/lib/kopfgeld/types";
import KopfgeldHandDuel from "./KopfgeldHandDuel";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import { useKopfgeldRoom } from "./useKopfgeldRoom";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import { armKlang, kfStummGeladen, setKfStumm, spieleKfTon } from "./kfKlang";
import "./kopfgeld-handy.css";

const PHASE_LABEL: Record<KopfgeldPhase, string> = {
  TURN_START: "Zugbeginn",
  INTERVENTION_WINDOW: "Sabotagefenster",
  ROLL_AND_MOVE: "Wurf",
  FIELD_RESOLVE: "Feld",
  MINIGAME_ACTIVE: "Duell",
  ROUND_SUMMARY: "Rundenende",
  FINAL_REVEAL: "Finale",
};

const BANK_TEXT: Record<BankRisiko, { label: string; text: string }> = {
  SICHER: { label: "Sicher", text: "1 Chip · +2 / −1 · 50 %" },
  HOCH: { label: "Hoch", text: "2 Chips · +4 / −2 · 40 %" },
  ALL_IN: { label: "All-in", text: "3 Chips · +6 / −3 · 30 %" },
};

function nonceFuer(prefix: string): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return `${prefix}-${c.randomUUID()}`.slice(0, 78);
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

function zeitS(ms: number): string {
  return String(Math.max(0, Math.ceil(ms / 1000)));
}

function fortschrittText(missionId: KopfgeldHandSicht["me"]["missionId"], f: MissionFortschritt): string {
  switch (missionId) {
    case "JAEGER":
      return `${Math.min(2, f.arenaSiege)} von 2 Arena-Siegen`;
    case "ZOCKER":
      return `${Math.min(2, f.bankErfolge)} von 2 Bankerfolgen`;
    case "SCHATTEN":
      return `${Math.min(2, f.sabotageTreffer)} von 2 Sabotagen`;
    case "UEBERLEBENDER":
      return `${Math.min(3, f.trefferUeberlebt)} von 3 Treffern überstanden`;
    case "DUELLANT":
      return `${Math.min(3, f.duelle)} von 3 Duellen`;
    case "SYNDIKAT_CHEF":
      return `${Math.min(2, f.syndikatAusgeloest)} von 2 Syndikat-Feldern`;
    default:
      return "";
  }
}

export default function KopfgeldHand({
  code,
  initial,
  meId,
  testDialog,
}: {
  code: string;
  initial: KopfgeldHandSicht;
  meId: string;
  /** W9 P3: Testauslöser (nur Prüfserver) – öffnet „Karten halten“. */
  testDialog?: string;
}) {
  const { state, setState, ended } = useKopfgeldRoom<KopfgeldHandSicht>(code, "play", initial);
  const sicht = state && state.code === code ? state : initial;
  const impuls = useSpielImpuls("kopfgeld", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [jetzt, setJetzt] = useState(0);
  const [offset, setOffset] = useState(0);
  const [stumm, setStumm] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vault, setVault] = useState(false);
  const vaultRef = useRef<HTMLDivElement>(null);
  const vaultZuRef = useRef<HTMLButtonElement>(null);
  const [kartenWahl, setKartenWahl] = useState<KartenOption | null>(null);

  // W9 P3: Testauslöser (nur Prüfserver) öffnet die Hand direkt.
  useEffect(() => {
    if (testDialog === "hand") setVault(true);
  }, [testDialog]);

  // W9 P3: Startfokus, Escape und Fokusfalle im offenen Hand-Overlay.
  useFokusFalle(vaultRef, vault);
  useEffect(() => {
    if (!vault) return;
    vaultZuRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setVault(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [vault]);

  // Serverzeit für Countdowns; vor der ersten Berührung gilt die Zeit aus der Sicht.
  useEffect(() => {
    const tick = () => setJetzt(Date.now());
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    setOffset(sicht.now - Date.now());
  }, [sicht.now]);
  const now = jetzt ? jetzt + offset : sicht.now;

  useEffect(() => {
    const wert = kfStummGeladen();
    setKfStumm(wert);
    setStumm(wert);
  }, []);

  // Web Audio und Vibration werden erst durch eine echte Berührung entsperrt.
  useEffect(() => {
    const on = () => armKlang();
    window.addEventListener("pointerdown", on, { passive: true });
    window.addEventListener("touchstart", on, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", on);
      window.removeEventListener("touchstart", on);
    };
  }, []);

  const schalteStumm = () => {
    const next = !stumm;
    setKfStumm(next);
    setStumm(next);
    if (!next) {
      armKlang();
      spieleKfTon("tick", 20);
    }
  };

  const act = useCallback(
    async (aktion: KopfgeldAktion): Promise<boolean> => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy(true);
      setFehler(null);
      const actionId = "actionId" in aktion && aktion.actionId ? aktion.actionId : nonceFuer("a");
      try {
        const res = await fetch(`/api/kopfgeld/${code}/action`, {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...aktion, actionId }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; state?: KopfgeldHandSicht }
          | null;
        if (data?.state && data.state.art === "hand") setState(data.state);
        if (!res.ok || data?.ok === false) {
          setFehler(data?.error ?? "Das hat nicht geklappt.");
          spieleKfTon("fehler", 80);
          return false;
        }
        if (aktion.type === "ROLL") spieleKfTon("wurf", 25);
        else if (aktion.type === "PLAY_CARD" || aktion.type === "COUNTER") spieleKfTon("karte", [30, 30, 40]);
        else if (aktion.type === "ARENA_TARGET") spieleKfTon("start", 25);
        else if (aktion.type === "DUEL_INPUT" && aktion.art !== "TAP") spieleKfTon("tick", 20);
        return true;
      } catch {
        setFehler("Keine Verbindung zum Server. Versuch es noch einmal.");
        spieleKfTon("fehler", 80);
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [code, setState],
  );

  // Ruhige Klänge für die wichtigen Momente: Duellstart, Licht, Ergebnis, Konter, Bank.
  const vorher = useRef<{
    revision: number;
    duellPhase: DuellSicht["phase"] | null;
    licht: boolean;
    bank: string | null;
    konter: boolean;
  } | null>(null);
  useEffect(() => {
    const d = sicht.duell;
    const bank = sicht.zug?.aufloesung?.bankErgebnis ?? null;
    const konterGegenMich =
      sicht.phase === "INTERVENTION_WINDOW" && sicht.zug?.fenster.konter?.zielId === meId;
    const alt = vorher.current;
    if (alt && alt.revision !== sicht.revision) {
      const binTeilnehmer = d ? d.angreiferId === meId || d.verteidigerId === meId : false;
      if (d && sicht.phase === "MINIGAME_ACTIVE" && (alt.duellPhase === null || alt.duellPhase === "ERGEBNIS")) {
        spieleKfTon("start", binTeilnehmer ? 25 : undefined);
      }
      if (d?.id === "LICHTSCHLAG" && d.lichtAn && !alt.licht) {
        spieleKfTon("licht", binTeilnehmer ? 70 : undefined);
      }
      if (d && d.phase === "ERGEBNIS" && alt.duellPhase !== "ERGEBNIS" && binTeilnehmer) {
        if (d.ergebnis?.siegerId === meId) spieleKfTon("gewinn", [40, 40, 90]);
        else if (d.ergebnis?.siegerId) spieleKfTon("verlust", 90);
      }
      if (konterGegenMich && !alt.konter) spieleKfTon("alarm", [50, 40, 50]);
      if (bank && bank !== alt.bank) {
        if (bank === "GEWINN") spieleKfTon("gewinn", [30, 30, 70]);
        else if (bank === "VERLUST") spieleKfTon("verlust", 80);
      }
    }
    vorher.current = {
      revision: sicht.revision,
      duellPhase: d?.phase ?? null,
      licht: Boolean(d?.lichtAn),
      bank,
      konter: konterGegenMich,
    };
  }, [sicht, meId]);

  // Kartenauswahl schließen, sobald das Fenster endet oder sich der Stand ändert.
  useEffect(() => {
    const offen = sicht.zug?.fenster.offen && !sicht.zug.fenster.konter && sicht.phase === "INTERVENTION_WINDOW";
    if (!offen) setKartenWahl(null);
  }, [sicht.phase, sicht.revision, sicht.zug?.fenster.konter, sicht.zug?.fenster.offen]);

  // Hand und Mission nur auf Halten zeigen: beim Loslassen schließt der Schirm.
  useEffect(() => {
    if (!vault) return;
    const zu = () => setVault(false);
    window.addEventListener("pointerup", zu);
    window.addEventListener("pointercancel", zu);
    window.addEventListener("blur", zu);
    return () => {
      window.removeEventListener("pointerup", zu);
      window.removeEventListener("pointercancel", zu);
      window.removeEventListener("blur", zu);
    };
  }, [vault]);

  const nameFuer = useCallback(
    (id: string | null | undefined) => (id ? (sicht.spieler.find((s) => s.id === id)?.name ?? "Unbekannt") : "Niemand"),
    [sicht.spieler],
  );

  const me = sicht.me;
  const meSpieler = sicht.spieler.find((s) => s.id === meId);
  const aktiv = sicht.spieler.find((s) => s.id === sicht.aktiverId) ?? null;
  const zug = sicht.zug;
  const phase = sicht.phase;
  const duell = sicht.duell;
  const aufl = zug?.aufloesung ?? null;
  const fenster = zug?.fenster ?? null;
  const konter = fenster?.konter ?? null;
  const konterGegenMich = phase === "INTERVENTION_WINDOW" && konter?.zielId === meId;
  const binAktiv = sicht.aktiverId === meId;
  const trink = sicht.settings.edition === "trink";
  const letztes = [...sicht.ereignisse].reverse().find((e) => e.text)?.text ?? null;
  const akt = "I".repeat(Math.min(3, Math.max(1, aktVonFeld(aktiv?.feld ?? 1, sicht.settings.length))));
  const traeger = sicht.kopfgeld.traegerId ? nameFuer(sicht.kopfgeld.traegerId) : null;

  const arenaWahl =
    phase === "FIELD_RESOLVE" && binAktiv && aufl?.schritt === "ARENA_WAHL" && sicht.optionen.arenaZiele.length > 0;
  const bankWahl =
    phase === "FIELD_RESOLVE" && binAktiv && aufl?.schritt === "BANK_WAHL" && sicht.optionen.bankRisiken.length > 0;
  const sabotageOptionen =
    phase === "INTERVENTION_WINDOW" && fenster?.offen && !konter && sicht.optionen.karten.length > 0;

  if (ended || !sicht) {
    return (
      <div className="kfhand" data-kopfgeld-status="ENDE">
        <main className="kfhand__ende">
          <p className="kfhand__kicker">KOPFGELD</p>
          <h1>Runde beendet</h1>
          <p>Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code.</p>
          <Link href="/verbinden" className="kfhand__aktion kfhand__link">
            Neuen Code eingeben
          </Link>
        </main>
        <SpielBuehne spiel="kopfgeld" handy zustand="IDLE" impuls={impuls} bass />
      </div>
    );
  }

  // ---------------------------------------------------------------- Lobby --
  if (sicht.status === "LOBBY") {
    return (
      <div className="kfhand" data-kopfgeld-status="LOBBY">
        <header className="kfhand__kopf">
          <div className="kfhand__kopfzeile">
            <p className="kfhand__marke">
              <span className="kfhand__mark" aria-hidden="true" />
              KOPFGELD
            </p>
            <button
              type="button"
              className="kfhand__kleinbtn"
              aria-pressed={stumm}
              onClick={schalteStumm}
            >
              {stumm ? "Ton aus" : "Ton an"}
            </button>
          </div>
        </header>
        <main className="kfhand__mitte kfhand__mitte--lobby">
          <p className="kfhand__kicker">Lobby · Code {code}</p>
          <h1 className="kfhand__titel">Du bist verbunden.</h1>
          <p className="kfhand__zeile">Warte auf den Start am Fernseher.</p>
          <ul className="kfhand__lobbyliste">
            {sicht.spieler.map((s) => (
              <li key={s.id} className={s.id === meId ? "is-ich" : ""}>
                {s.name}
                {s.id === meId ? " (du)" : ""}
              </li>
            ))}
          </ul>
          <p className="kfhand__hinweis">
            {sicht.settings.length === "blitz" ? "Blitzrunde, 20 Felder" : "Standardrunde, 36 Felder"} ·{" "}
            {sicht.settings.edition === "trink" ? "Trink-Edition" : "Standard-Edition"}
          </p>
          <p className="kfhand__hinweis">
            Im Spiel hältst du „Karten halten“ gedrückt, um deine Hand und Mission zu sehen.
          </p>
        </main>
        <footer className="kfhand__unten">
          <p className="kfhand__warte">Der TV leitet die Runde.</p>
        </footer>
        <SpielBuehne spiel="kopfgeld" handy zustand="IDLE" impuls={impuls} bass />
      </div>
    );
  }

  // --------------------------------------------------------------- Finale --
  if (sicht.status === "FINAL") {
    const finale = sicht.finale;
    const meine = finale?.zeilen.find((z) => z.spielerId === meId) ?? null;
    const reihenfolge = finale ? [...finale.zeilen].sort((a, b) => a.platz - b.platz) : [];
    return (
      <div className="kfhand" data-kopfgeld-status="FINAL">
        <header className="kfhand__kopf">
          <div className="kfhand__kopfzeile">
            <p className="kfhand__marke">
              <span className="kfhand__mark" aria-hidden="true" />
              KOPFGELD
            </p>
            <button type="button" className="kfhand__kleinbtn" aria-pressed={stumm} onClick={schalteStumm}>
              {stumm ? "Ton aus" : "Ton an"}
            </button>
          </div>
        </header>
        <main className="kfhand__mitte kfhand__mitte--finale">
          <p className="kfhand__kicker">Das Finale</p>
          {meine ? (
            <>
              <h1 className="kfhand__titel">Platz {meine.platz}</h1>
              <p className="kfhand__finalepunkte">{meine.endstand} Punkte</p>
              <p className="kfhand__zeile">
                {meine.chips} Chips · {meine.schlucke + meine.finaleSchlucke} Schlucke
              </p>
              <p className="kfhand__zeile">
                Mission {MISSION_LABEL[meine.missionId]}: {meine.missionErfuellt ? "erfüllt" : "nicht erfüllt"}
                {meine.bonus > 0 ? ` · +${meine.bonus} Bonus` : ""}
              </p>
              {meine.finaleSchlucke > 0 ? (
                <p className="kfhand__strafe">{meine.finaleSchlucke} Schlucke im Finale</p>
              ) : null}
            </>
          ) : (
            <h1 className="kfhand__titel">Abgerechnet</h1>
          )}
          <ul className="kfhand__lobbyliste kfhand__lobbyliste--finale">
            {reihenfolge.map((z) => (
              <li key={z.spielerId} className={z.spielerId === meId ? "is-ich" : ""}>
                <span>Platz {z.platz} · {nameFuer(z.spielerId)}</span>
                <span>{z.endstand} Punkte</span>
              </li>
            ))}
          </ul>
          <p className="kfhand__hinweis">Der TV startet „Nochmal“ oder eine neue Runde.</p>
        </main>
        <footer className="kfhand__unten">
          <p className="kfhand__warte">Schau auf den Fernseher.</p>
        </footer>
        <SpielBuehne spiel="kopfgeld" handy zustand="SIEG_FREUDE" sieg impuls={impuls} bass />
      </div>
    );
  }

  // ---------------------------------------------------------------- Spiel --
  let mitte: ReactNode = null;
  let unten: ReactNode = null;

  if (duell) {
    mitte = (
      <KopfgeldHandDuel duell={duell} sicht={sicht} meId={meId} now={now} act={act} busy={busy} fehler={fehler} />
    );
    unten = (
      <p className="kfhand__warte">
        {duell.angreiferId === meId || duell.verteidigerId === meId
          ? duell.phase === "ERGEBNIS"
            ? "Das Duell ist entschieden."
            : `Duell gegen ${nameFuer(duell.angreiferId === meId ? duell.verteidigerId : duell.angreiferId)}.`
          : "Du schaust zu."}
      </p>
    );
  } else if (arenaWahl) {
    mitte = (
      <>
        <p className="kfhand__kicker">Arena</p>
        <h1 className="kfhand__titel">Wen forderst du heraus?</h1>
        <p className="kfhand__zeile">Der Gewinner nimmt Chips. Der Verlierer trinkt in Trink-Runden.</p>
        <div className="kfhand__wahlliste">
          {sicht.optionen.arenaZiele.map((id) => (
            <button
              key={id}
              type="button"
              className="kfhand__wahl"
              disabled={busy}
              onClick={() => void act({ type: "ARENA_TARGET", zielId: id })}
            >
              {nameFuer(id)}
            </button>
          ))}
        </div>
      </>
    );
    unten = <p className="kfhand__warte">Wähle dein Ziel.</p>;
  } else if (kartenWahl) {
    const wahl = kartenWahl;
    mitte = (
      <>
        <p className="kfhand__kicker">{KARTEN_LABEL[wahl.karte]} · Ziel wählen</p>
        <h1 className="kfhand__titel">{KARTEN_TEXT[wahl.karte]}</h1>
        <div className="kfhand__wahlliste">
          {wahl.ziele.map((id) => (
            <button
              key={id}
              type="button"
              className="kfhand__wahl"
              disabled={busy}
              onClick={() => {
                const karte: SabotageKarte = wahl.karte;
                setKartenWahl(null);
                void act({ type: "PLAY_CARD", karte, zielId: id });
              }}
            >
              {nameFuer(id)}
            </button>
          ))}
        </div>
      </>
    );
    unten = (
      <button type="button" className="kfhand__aktion kfhand__aktion--leise" onClick={() => setKartenWahl(null)}>
        Zurück
      </button>
    );
  } else if (phase === "INTERVENTION_WINDOW" && zug && konterGegenMich && konter) {
    const quelle = nameFuer(konter.quelleId);
    mitte = (
      <>
        <p className="kfhand__kicker">Gegenzug · {zeitS(konter.endetAt - now)} s</p>
        <h1 className="kfhand__titel">{KARTEN_LABEL[konter.karte]} gegen dich</h1>
        <p className="kfhand__zeile">{quelle} setzt {KARTEN_LABEL[konter.karte]} ein.</p>
        <p className="kfhand__zeile">{KARTEN_TEXT[konter.karte]}</p>
        <p className="kfhand__hinweis">Kontere mit Schild oder Spiegel – oder lass es zu.</p>
      </>
    );
    unten = (
      <div className="kfhand__aktionen">
        {sicht.optionen.konter.map((karte) => (
          <button
            key={karte}
            type="button"
            className="kfhand__aktion"
            disabled={busy}
            onClick={() => void act({ type: "COUNTER", karte })}
          >
            {KARTEN_LABEL[karte]} spielen
          </button>
        ))}
        <button
          type="button"
          className="kfhand__aktion kfhand__aktion--leise"
          disabled={busy}
          onClick={() => void act({ type: "DECLINE_COUNTER" })}
        >
          Ablehnen
        </button>
      </div>
    );
  } else if (sabotageOptionen && fenster) {
    mitte = (
      <>
        <p className="kfhand__kicker">Sabotagefenster · {zeitS(fenster.endetAt - now)} s</p>
        <h1 className="kfhand__titel">{binAktiv ? "Du bist am Zug." : `${nameFuer(sicht.aktiverId)} ist am Zug.`}</h1>
        <p className="kfhand__zeile">
          Du kannst eine Karte spielen. Pro Fenster zählt eine Karte, höchstens zwei Angebote.
        </p>
        <p className="kfhand__hinweis">
          Angebote {fenster.angebote} von 2 · {letztes ?? "Noch keine Karte gespielt."}
        </p>
      </>
    );
    unten = (
      <div className="kfhand__aktionen">
        {sicht.optionen.karten.map((option) => (
          <button
            key={option.karte}
            type="button"
            className="kfhand__aktion"
            disabled={busy}
            onClick={() => {
              setKartenWahl(option);
            }}
          >
            {KARTEN_LABEL[option.karte]} spielen
          </button>
        ))}
      </div>
    );
  } else if (phase === "INTERVENTION_WINDOW" && zug && fenster) {
    mitte = (
      <>
        <p className="kfhand__kicker">Sabotagefenster · {zeitS(fenster.endetAt - now)} s</p>
        <h1 className="kfhand__titel">{binAktiv ? "Du bist am Zug." : `${nameFuer(sicht.aktiverId)} ist am Zug.`}</h1>
        <p className="kfhand__zeile">
          {fenster.angebote === 0
            ? "Noch keine Sabotage. Das Fenster läuft."
            : `${fenster.angebote} ${fenster.angebote === 1 ? "Angebot" : "Angebote"} im Fenster.`}
        </p>
        <p className="kfhand__hinweis">{letztes ?? "Gleich wird gewürfelt."}</p>
      </>
    );
    unten = <p className="kfhand__warte">Schau auf den Fernseher.</p>;
  } else if (phase === "ROLL_AND_MOVE" && zug) {
    if (binAktiv && sicht.optionen.roll) {
      mitte = (
        <>
          <p className="kfhand__kicker">Wurf · noch {zeitS(sicht.phaseEndetAt - now)} s</p>
          <h1 className="kfhand__titel">Du bist am Zug.</h1>
          <p className="kfhand__zeile">Würfle am Handy. Der TV zeigt deinen Wurf.</p>
          {me.fessel > 0 ? <p className="kfhand__strafe">Fessel: −{me.fessel} auf den Wurf</p> : null}
          {me.blind ? <p className="kfhand__strafe">Blinder Wurf: der Wert bleibt verdeckt</p> : null}
        </>
      );
      unten = (
        <button type="button" className="kfhand__aktion kfhand__aktion--gross" disabled={busy} onClick={() => void act({ type: "ROLL" })}>
          Würfeln
        </button>
      );
    } else if (zug.wurf) {
      const w = zug.wurf;
      const verdeckt = w.blind && now < w.ankunftAt;
      mitte = (
        <>
          <p className="kfhand__kicker">{binAktiv ? "Dein Wurf" : `Wurf von ${nameFuer(zug.spielerId)}`}</p>
          {verdeckt ? (
            <>
              <h1 className="kfhand__titel">Blinder Wurf</h1>
              <p className="kfhand__zeile">Der Wert bleibt bis zur Ankunft verdeckt.</p>
            </>
          ) : (
            <>
              <p className="kfhand__wurfzahl">{w.effektiv}</p>
              <p className="kfhand__zeile">
                {w.schritte} {w.schritte === 1 ? "Feld" : "Felder"}: {w.von} nach {w.ziel}
              </p>
              {w.effektiv < w.wert ? <p className="kfhand__hinweis">Gewürfelt {w.wert}, Fessel zieht 2 ab.</p> : null}
            </>
          )}
          <p className="kfhand__hinweis">Schau auf den Fernseher.</p>
        </>
      );
      unten = <p className="kfhand__warte">Die Figur läuft.</p>;
    } else {
      mitte = (
        <>
          <p className="kfhand__kicker">Wurf · noch {zeitS(sicht.phaseEndetAt - now)} s</p>
          <h1 className="kfhand__titel">{nameFuer(sicht.aktiverId)} ist am Zug.</h1>
          <p className="kfhand__zeile">{nameFuer(sicht.aktiverId)} würfelt am Handy.</p>
          <p className="kfhand__hinweis">{letztes ?? "Schau auf den Fernseher."}</p>
        </>
      );
      unten = <p className="kfhand__warte">Schau auf den Fernseher.</p>;
    }
  } else if (phase === "FIELD_RESOLVE" && zug && aufl) {
    if (bankWahl) {
      mitte = (
        <>
          <p className="kfhand__kicker">Bank · Feld {aufl.feldIndex}</p>
          <h1 className="kfhand__titel">Wie viel wagst du?</h1>
          <p className="kfhand__zeile">
            Du hast {meSpieler?.chips ?? 0} {(meSpieler?.chips ?? 0) === 1 ? "Chip" : "Chips"}.
          </p>
          <p className="kfhand__hinweis">All-in löst danach eine Kopfgeld-Prüfung aus.</p>
        </>
      );
      unten = (
        <div className="kfhand__aktionen">
          {sicht.optionen.bankRisiken.map((risiko) => (
            <button
              key={risiko}
              type="button"
              className="kfhand__aktion kfhand__bankbtn"
              data-bank={risiko}
              disabled={busy}
              onClick={() => void act({ type: "BANK", risiko })}
            >
              <span>{BANK_TEXT[risiko].label}</span>
              <span className="kfhand__banktext">{BANK_TEXT[risiko].text}</span>
            </button>
          ))}
        </div>
      );
    } else {
      let text: string | null = null;
      if (aufl.schritt === "ARENA_WAHL") text = "Ziel am Handy wählen.";
      else if (aufl.schritt === "BANK_WAHL") text = "Bankstufe am Handy wählen.";
      else if (aufl.typ === "BANK" && aufl.bankErgebnis === "GEWINN") text = "Bank gewonnen.";
      else if (aufl.typ === "BANK" && aufl.bankErgebnis === "VERLUST") text = "Bank verloren.";
      else if (aufl.typ === "BANK" && aufl.bankErgebnis === "KEIN_EINSATZ") text = "Kein Einsatz möglich.";
      else if (aufl.typ === "ZIEL") text = "Das Ziel ist erreicht.";
      else text = letztes;
      mitte = (
        <>
          <p className="kfhand__kicker">Feld {aufl.feldIndex}</p>
          <h1 className="kfhand__titel">{FELD_LABEL[aufl.typ]}</h1>
          {text ? <p className="kfhand__zeile">{text}</p> : null}
          {binAktiv && aufl.typ === "ARENA" && aufl.arenaZielId ? (
            <p className="kfhand__hinweis">Du forderst {nameFuer(aufl.arenaZielId)} heraus.</p>
          ) : null}
          <p className="kfhand__hinweis">Schau auf den Fernseher.</p>
        </>
      );
      unten = <p className="kfhand__warte">Schau auf den Fernseher.</p>;
    }
  } else if (phase === "ROUND_SUMMARY") {
    mitte = (
      <>
        <p className="kfhand__kicker">Runde {sicht.runde}</p>
        <h1 className="kfhand__titel">Runde beendet.</h1>
        <p className="kfhand__zeile">{letztes ?? "Der Nächste ist dran."}</p>
        <p className="kfhand__hinweis">Gleich geht es weiter.</p>
      </>
    );
    unten = <p className="kfhand__warte">Kurze Pause.</p>;
  } else {
    mitte = (
      <>
        <p className="kfhand__kicker">{phase ? PHASE_LABEL[phase] : "Bereit"}</p>
        <h1 className="kfhand__titel">{aktiv ? `${aktiv.name} ist am Zug.` : "Gleich geht es los."}</h1>
        <p className="kfhand__zeile">{letztes ?? "Schau auf den Fernseher."}</p>
        <p className="kfhand__hinweis">Deine Karten und deine Mission siehst du, wenn du „Karten halten“ gedrückt hältst.</p>
      </>
    );
    unten = <p className="kfhand__warte">Schau auf den Fernseher.</p>;
  }

  // Fehler außerhalb eines Duells (das Duell zeigt seinen eigenen Fehler).
  const fehlerzeile =
    fehler && !duell ? (
      <p className="kfhand__fehler" role="alert">
        {fehler}
      </p>
    ) : null;

  return (
    <div className="kfhand" data-kopfgeld-status="RUNNING" data-kopfgeld-phase={phase ?? ""}>
      <header className="kfhand__kopf">
        <div className="kfhand__kopfzeile">
          <p className="kfhand__marke">
            <span className="kfhand__mark" aria-hidden="true" />
            KOPFGELD
          </p>
          <div className="kfhand__kopfknöpfe">
            <button
              type="button"
              className="kfhand__kleinbtn"
              data-vault-btn
              aria-expanded={vault}
              aria-label="Karten und Mission halten zum Anzeigen"
              onPointerDown={(event) => {
                event.preventDefault();
                armKlang();
                setVault(true);
              }}
              onPointerUp={() => setVault(false)}
              onPointerCancel={() => setVault(false)}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  event.preventDefault();
                  setVault(true);
                }
              }}
              onKeyUp={(event) => {
                if (event.key === " " || event.key === "Enter") setVault(false);
              }}
            >
              Karten halten
            </button>
            <button type="button" className="kfhand__kleinbtn" aria-pressed={stumm} onClick={schalteStumm}>
              {stumm ? "Ton aus" : "Ton an"}
            </button>
          </div>
        </div>
        <div className="kfhand__status">
          <p>
            {phase ? PHASE_LABEL[phase] : "Bereit"}
            {aktiv ? ` · ${aktiv.name}` : ""}
          </p>
          <p>
            Runde {sicht.runde} · Akt {akt}
          </p>
        </div>
        <div className="kfhand__werte">
          <div className="kfhand__wert">
            <span>Feld</span>
            <strong>{meSpieler?.feld ?? 1}</strong>
          </div>
          <div className="kfhand__wert">
            <span>Chips</span>
            <strong>{meSpieler?.chips ?? 0}</strong>
          </div>
          {trink ? (
            <div className="kfhand__wert">
              <span>Schlucke</span>
              <strong>{meSpieler?.schlucke ?? 0}</strong>
            </div>
          ) : null}
          <div className="kfhand__wert kfhand__wert--bounty">
            <span>Kopfgeld</span>
            <strong>{traeger ? `${sicht.kopfgeld.wert} · ${traeger}` : "–"}</strong>
          </div>
        </div>
      </header>

      <section
        className={`kfhand__mitte${
          !duell && !arenaWahl && !kartenWahl && !konterGegenMich && !sabotageOptionen && !bankWahl
            ? " kfhand__mitte--zentriert"
            : ""
        }`}
        aria-live="polite"
      >
        {mitte}
      </section>

      <footer className="kfhand__unten">
        {fehlerzeile}
        {unten}
      </footer>

      {vault ? (
        <div
          ref={vaultRef}
          className="kfhand__vault"
          role="dialog"
          aria-modal="true"
          aria-label="Deine Hand und Mission"
          data-test-dialog={testDialog === "hand" ? "hand" : undefined}
        >
          <p className="kfhand__kicker">Nur für dich</p>
          <h2 className="kfhand__vaulttitel">Deine Hand</h2>
          {me.hand.length === 0 ? (
            <p className="kfhand__zeile">Keine Karten. Lande auf Verrat, um eine zu ziehen.</p>
          ) : (
            <ul className="kfhand__karten">
              {me.hand.map((karte, i) => (
                <li key={`${karte}-${i}`} className="kfhand__karte">
                  <strong>{KARTEN_LABEL[karte]}</strong>
                  <span>{KARTEN_TEXT[karte]}</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="kfhand__vaulttitel">Deine Mission</h2>
          <p className="kfhand__missionname">{MISSION_LABEL[me.missionId]}</p>
          <p className="kfhand__zeile">{MISSION_TEXT[me.missionId]}</p>
          <p className="kfhand__hinweis">{fortschrittText(me.missionId, me.missionFortschritt)}</p>
          <p className="kfhand__vaultschluss">Loslassen zum Schließen.</p>
          <button
            ref={vaultZuRef}
            type="button"
            className="kfhand__vaultzu"
            data-kf-vault-close
            onClick={() => setVault(false)}
          >
            Schließen
          </button>
        </div>
      ) : null}
      <SpielBuehne spiel="kopfgeld" handy zustand={phase === "MINIGAME_ACTIVE" ? "AKTION" : "AKTIV_BEREIT"} impuls={impuls} bass sieg={Boolean(sicht.finale)} />
    </div>
  );
}
