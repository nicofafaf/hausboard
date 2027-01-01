"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useSpielImpuls } from "@/components/game/juice/useSpielImpuls";
import { armKlang, nsStumm, setNsStumm, spieleNsTon } from "@/lib/nullstunde/audio";
import {
  NULLSTUNDE_TARN_TEXT,
  type NullstundeHandAktion,
  type NullstundeHandSicht,
  type NullstundeProtokoll,
} from "@/lib/nullstunde/types";
import {
  AbzeichenSymbol,
  EingabeSchlossSymbol,
  LockdownSymbol,
  RissSymbol,
  SicherungSymbol,
} from "./NullstundeSymbole";
import { useNullstundeRoom } from "./useNullstundeRoom";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import "./nullstunde-handy.css";

const ZIFFERN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function zeitText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function neueActionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // Rückfall unten.
  }
  return `a-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function protokollKurz(p: NullstundeProtokoll, meId: string): { id: string; text: string; betont?: boolean }[] {
  const zeilen: { id: string; text: string; betont?: boolean }[] = [];
  zeilen.push({ id: "code", text: `Code: ${p.code.join(" · ")}`, betont: true });
  zeilen.push({
    id: "ausgang",
    text:
      p.ausgang === "LOYALISTEN_SIEG"
        ? p.grund === "SABOTEUR_ENTLARVT"
          ? "Loyalisten-Sieg: Saboteur entlarvt."
          : "Loyalisten-Sieg: Tresor offen."
        : p.grund === "TRESOR_EXPLODIERT"
          ? "Saboteur-Sieg: Tresor explodiert."
          : "Saboteur-Sieg: Zeit abgelaufen.",
    betont: true,
  });
  for (const r of p.rollen) {
    zeilen.push({ id: `rolle-${r.spielerId}`, text: `${r.name}: ${r.rolle === "SABOTEUR" ? "Saboteur" : "Loyalist"}` });
  }
  for (const e of p.eingaben.filter((x) => x.spielerId === meId)) {
    zeilen.push({
      id: `e-${e.nr}`,
      text: `Deine Eingabe: Zylinder ${e.zylinder + 1}, Ziffer ${e.ziffer} (${e.richtig ? "richtig" : "falsch"})`,
    });
  }
  const mich = p.trink.find((t) => t.spielerId === meId);
  if (mich) {
    zeilen.push({ id: "trink", text: `Deine Schlucke: ${mich.summe} (gesamt ${mich.gesamt})` });
  }
  return zeilen;
}

export default function NullstundeHand({
  code,
  initial,
  meId,
  testDialog,
}: {
  code: string;
  initial: NullstundeHandSicht;
  meId: string;
  /** W9 P3: Testauslöser (nur Prüfserver) – öffnet das Dossier. */
  testDialog?: string;
}) {
  const { state, setState, ended } = useNullstundeRoom<NullstundeHandSicht>(code, "play", initial);
  const sicht = state && state.code === code ? state : null;
  const nsImpuls = useSpielImpuls("nullstunde", sicht?.ereignisse.map((e) => e.text) ?? []);
  const [busy, setBusy] = useState(false);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [jetzt, setJetzt] = useState(0);
  const [stumm, setStumm] = useState(false);
  const [dossierOffen, setDossierOffen] = useState(false);
  const dossierRef = useRef<HTMLDivElement>(null);
  const dossierZuRef = useRef<HTMLButtonElement>(null);
  const testGeoeffnet = useRef(false);
  const [reduziert, setReduziert] = useState(false);
  const letzterTon = useRef("");

  useEffect(() => {
    setStumm(nsStumm());
    const tick = () => setJetzt(Date.now());
    tick();
    const id = window.setInterval(tick, 100);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const setze = () => setReduziert(mq.matches);
    setze();
    mq.addEventListener?.("change", setze);
    const beimWeg = () => {
      if (document.visibilityState === "hidden") setDossierOffen(false);
    };
    document.addEventListener("visibilitychange", beimWeg);
    return () => {
      window.clearInterval(id);
      mq.removeEventListener?.("change", setze);
      document.removeEventListener("visibilitychange", beimWeg);
    };
  }, []);

  // Blickschutz: beim Verlassen der Seite nie offen lassen.
  useEffect(() => {
    if (sicht?.status === "LOBBY" || sicht?.status === "ENDE") setDossierOffen(false);
  }, [sicht?.status]);

  // W9 P3: Testauslöser (nur Prüfserver) öffnet das Dossier in laufender Runde.
  useEffect(() => {
    if (testDialog !== "dossier" || testGeoeffnet.current) return;
    if (!sicht || sicht.status === "LOBBY" || sicht.status === "ENDE") return;
    testGeoeffnet.current = true;
    setDossierOffen(true);
  }, [testDialog, sicht]);

  // W9 P3: Startfokus, Escape und Fokusfalle im Dossier.
  useFokusFalle(dossierRef, dossierOffen);
  useEffect(() => {
    if (!dossierOffen) return;
    dossierZuRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDossierOffen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dossierOffen]);

  const senden = useCallback(
    async (aktion: NullstundeHandAktion, still = false) => {
      if (busy) return;
      setBusy(true);
      if (!still) setHinweis(null);
      try {
        const res = await fetch(`/api/nullstunde/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...aktion, actionId: aktion.actionId ?? neueActionId() }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string | null; sicht?: NullstundeHandSicht | null }
          | null;
        if (data?.sicht) setState(data.sicht);
        if (!res.ok || data?.ok === false) setHinweis(data?.error ?? "Das hat nicht geklappt.");
      } catch {
        setHinweis("Keine Verbindung. Versuche es noch einmal.");
      } finally {
        setBusy(false);
      }
    },
    [busy, code, setState],
  );

  const tonUmschalten = useCallback(() => {
    armKlang();
    const neu = !stumm;
    setStumm(neu);
    setNsStumm(neu);
  }, [stumm]);

  const jetztMs = jetzt || sicht?.now || Date.now();

  // Wirkung → Ton und Vibration am Handy.
  useEffect(() => {
    if (!sicht) return;
    const w = sicht.wirkung;
    if (!w) return;
    const key = `${w.art}-${w.nr}`;
    if (letzterTon.current === key) return;
    letzterTon.current = key;
    if (w.art === "RICHTIG" && "spielerId" in w && w.spielerId === meId) spieleNsTon("stahlriegel", { vibration: true });
    else if (w.art === "FALSCH" && "spielerId" in w && w.spielerId === meId) spieleNsTon("subbassalarm", { vibration: true });
    else if (w.art === "LOCKDOWN_START") spieleNsTon("lockdown", { vibration: true });
    else if (w.art === "LOCKDOWN_ENDE") {
      const letzte = [...sicht.ereignisse].reverse().find((e) => e.art.startsWith("LOCKDOWN_"));
      if (letzte?.art === "LOCKDOWN_GESPERRT") spieleNsTon("gesperrt", { vibration: true });
    }
  }, [meId, sicht]);

  useEffect(() => {
    if (!sicht || sicht.status !== "ENDE" || !sicht.protokoll) return;
    const key = `ENDE-${sicht.protokoll.beendetAt}-${sicht.runde}`;
    if (letzterTon.current === key) return;
    letzterTon.current = key;
    if (sicht.protokoll.ausgang === "LOYALISTEN_SIEG") spieleNsTon("tresor_oeffnung", { vibration: true });
    else spieleNsTon("sieg", { vibration: true });
  }, [sicht]);

  const protokollZeilen = useMemo(
    () => (sicht?.protokoll ? protokollKurz(sicht.protokoll, meId) : []),
    [meId, sicht?.protokoll],
  );

  if (ended || !sicht) {
    return (
      <div className="nsh" data-ns-hand>
        <main className="nsh__ende">
          <p className="nsh__kicker">NULLSTUNDE</p>
          <h1>Runde beendet</h1>
          <p>Der Code gilt nicht mehr. Der Fernseher zeigt den nächsten Code.</p>
        </main>
      </div>
    );
  }

  const me = sicht.me;
  const trink = sicht.settings.edition === "TRINK";
  const restS = sicht.phase === "TRESOR_ACTIVE"
    ? Math.max(0, Math.ceil((sicht.restMs - Math.max(0, jetztMs - sicht.now)) / 1000))
    : Math.ceil(sicht.restMs / 1000);
  const zugriffRestS = me.zugriffEndetAt ? Math.max(0, Math.ceil((me.zugriffEndetAt - jetztMs) / 1000)) : 0;
  const zugriffName = sicht.zugriff?.name ?? null;
  const stimmenNoetig = sicht.lockdown?.stimmenNoetig ?? 1;
  const stimmenAbgegeben = sicht.lockdown?.stimmenAbgegeben ?? 0;
  const andere = [...sicht.spieler].filter((s) => s.id !== meId).sort((a, b) => a.sitz - b.sitz);
  const statusText = me.gesperrt
    ? "GESPERRT"
    : sicht.status === "LOBBY"
      ? "WARTEN"
      : sicht.phase === "DOSSIER_DEAL"
        ? "DOSSIER"
        : sicht.phase === "LOCKDOWN_VOTE"
          ? "ABSTIMMUNG"
          : sicht.status === "ENDE"
            ? "PROTOKOLL"
            : me.hatZugriff
              ? "EINGABE FREI"
              : "EINGABE FREI";

  const halteButton = (an: boolean) => {
    if (sicht.status === "ENDE") return;
    setDossierOffen(an);
  };

  return (
    <div className="nsh" data-ns-hand data-ns-status={statusText} data-ns-phase={sicht.phase ?? sicht.status}>
      {/* --- Zone 1: Avatar, Sicherungen, Status, Schluck-Zähler --- */}
      <header className="nsh__kopf">
        <div className="nsh__avatar" aria-hidden="true">
          <span>{me.name.slice(0, 1).toUpperCase()}</span>
        </div>
        <div className="nsh__kopfdaten">
          <p className="nsh__name" data-ns-name>
            {me.name}
          </p>
          <p className="nsh__status" data-ns-status-text>
            {statusText}
            {sicht.phase === "TRESOR_ACTIVE" && !me.gesperrt && !me.hatZugriff && zugriffName ? ` · ${zugriffName} gibt ein` : ""}
          </p>
        </div>
        <div className="nsh__kopfrechts">
          <div className="nsh__sicherungen" role="img" aria-label={`Sicherungen: ${sicht.sicherungen} von ${sicht.sicherungenMax}`} data-ns-sicherungen={sicht.sicherungen}>
            {Array.from({ length: sicht.sicherungenMax }, (_, i) => (
              <span key={i} className={i < sicht.sicherungen ? "nsh__sich is-an" : "nsh__sich is-aus"}>
                <SicherungSymbol size={24} an={i < sicht.sicherungen} />
              </span>
            ))}
          </div>
          {trink ? (
            <p className="nsh__schlucke" data-ns-schlucke={me.schluckeGesamt}>
              {me.schluckeGesamt} {me.schluckeGesamt === 1 ? "Schluck" : "Schlucke"}
            </p>
          ) : null}
          <button type="button" className="nsh__ton" onClick={tonUmschalten} aria-pressed={!stumm} data-ns-ton>
            {stumm ? "Ton aus" : "Ton an"}
          </button>
        </div>
      </header>

      {/* --- Zone 2: Kontext-Aktion --- */}
      <main className="nsh__mitte" aria-live="polite">
        {sicht.status === "LOBBY" ? (
          <section className="nsh__block">
            <p className="nsh__kicker">Lobby</p>
            <h1 className="nsh__titel">Bereit.</h1>
            <p className="nsh__text">
              Der Fernseher startet die Runde, sobald 3 bis 8 Spieler verbunden sind. Haltet das Dossier unten
              gedrückt, sobald es verteilt wird.
            </p>
            <p className="nsh__meta">Mitspieler: {sicht.spieler.length} von 8</p>
            {sicht.settings.tarnHinweis ? (
              <p className="nsh__text" data-ns-tarn-text>
                {NULLSTUNDE_TARN_TEXT}
              </p>
            ) : null}
          </section>
        ) : null}

        {sicht.status === "RUNNING" && sicht.phase === "DOSSIER_DEAL" ? (
          <section className="nsh__block">
            <p className="nsh__kicker">Dossier-Ausgabe</p>
            <h1 className="nsh__titel">Dossier ansehen</h1>
            <p className="nsh__text">
              Halte unten „Dossier halten“ gedrückt. Nur du siehst deine Rolle und deinen Hinweis oder Auftrag.
            </p>
            <p className="nsh__grosszahl" data-ns-countdown>
              {Math.max(0, restS)} s
            </p>
            <p className="nsh__meta">Der Tresor startet danach von selbst.</p>
          </section>
        ) : null}

        {sicht.status === "RUNNING" && sicht.phase === "TRESOR_ACTIVE" ? (
          <>
            {me.hatZugriff ? (
              <section className="nsh__block" data-ns-eingabe>
                <div className="nsh__zeile">
                  <p className="nsh__kicker">Du gibst ein</p>
                  <p className="nsh__timer" data-ns-zugriff-rest>
                    {zugriffRestS} s
                  </p>
                </div>
                <p className="nsh__text">
                  <EingabeSchlossSymbol size={20} /> Zylinder {me.aktuelleStelle + 1}: Wähle die Ziffer. Niemand sonst
                  sieht deine Eingabe.
                </p>
                <div className="nsh__ziffern" role="group" aria-label="Ziffer wählen">
                  {ZIFFERN.map((z) => (
                    <button
                      key={z}
                      type="button"
                      className="nsh__ziffer"
                      disabled={busy}
                      data-ns-ziffer={z}
                      onClick={() => void senden({ type: "ENTER_DIGIT", ziffer: z })}
                    >
                      {z}
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <section className="nsh__block">
                <div className="nsh__zeile">
                  <p className="nsh__kicker">Tresor · Zylinder {me.aktuelleStelle + 1}</p>
                  <p className="nsh__timer" data-ns-tresor-rest>
                    {zeitText(Math.max(0, restS * 1000))}
                  </p>
                </div>
                {me.gesperrt ? (
                  <p className="nsh__warnung" data-ns-gesperrt>
                    <RissSymbol size={22} /> Gesperrt. Du gibst diese Runde nicht ein. Stimme per Zuruf, du darfst
                    weiter abstimmen und Lockdown auslösen.
                  </p>
                ) : (
                  <p className="nsh__text">
                    {zugriffName
                      ? `${zugriffName} hat gerade den Zugriff.`
                      : "Die Gruppe einigt sich, wer eingibt. Übernimm den Zugriff für 10 Sekunden."}
                  </p>
                )}
                <button
                  type="button"
                  className="nsh__haupt"
                  disabled={busy || me.gesperrt || Boolean(sicht.zugriff)}
                  data-ns-claim
                  onClick={() => void senden({ type: "CLAIM_INPUT" })}
                >
                  <EingabeSchlossSymbol size={22} /> Eingabe übernehmen
                </button>
                <button
                  type="button"
                  className="nsh__neben"
                  disabled={busy || !me.kannLockdownAusloesen}
                  data-ns-lockdown
                  onClick={() => void senden({ type: "TRIGGER_LOCKDOWN" })}
                >
                  <LockdownSymbol size={22} /> Lockdown auslösen ({me.lockdownsUebrig})
                </button>
              </section>
            )}
          </>
        ) : null}

        {sicht.status === "RUNNING" && sicht.phase === "LOCKDOWN_VOTE" && sicht.lockdown ? (
          <section className="nsh__block" data-ns-abstimmung>
            <div className="nsh__zeile">
              <p className="nsh__kicker">
                <LockdownSymbol size={20} /> Geheime Abstimmung
              </p>
              <p className="nsh__timer" data-ns-vote-zeit>
                {Math.max(0, Math.ceil(((sicht.lockdown.endetAt ?? jetztMs) - jetztMs) / 1000))} s
              </p>
            </div>
            <p className="nsh__text">
              {sicht.lockdown.ausgeloestVonName} hat den Lockdown ausgelöst. Der Timer friert ein. {stimmenAbgegeben}{" "}
              Stimmen abgegeben, {stimmenNoetig} für eine Mehrheit.
            </p>
            {me.hatAbgestimmt ? (
              <p className="nsh__warnung" data-ns-vote-fertig>
                <AbzeichenSymbol size={22} /> Stimme abgegeben. Warte auf die anderen.
              </p>
            ) : (
              <div className="nsh__stimmen" role="group" aria-label="Verdächtige wählen">
                {andere.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="nsh__stimme"
                    disabled={busy || !me.kannAbstimmen}
                    data-ns-vote={s.id}
                    onClick={() => void senden({ type: "VOTE", zielId: s.id })}
                  >
                    <span>{s.name}</span>
                    <span className="nsh__stimmzettel">wählen</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {sicht.status === "ENDE" && sicht.protokoll ? (
          <section className="nsh__block nsh__block--protokoll" data-ns-protokoll>
            <p className="nsh__kicker">Protokoll · Runde {sicht.runde}</p>
            <h1 className={`nsh__titel${sicht.protokoll.ausgang === "SABOTEUR_SIEG" ? " is-saboteur" : ""}`}>
              {sicht.protokoll.ausgang === "LOYALISTEN_SIEG" ? "Loyalisten-Sieg" : "Saboteur-Sieg"}
            </h1>
            <ul className="nsh__protokoll">
              {protokollZeilen.map((z) => (
                <li key={z.id} className={z.betont ? "is-betont" : ""}>
                  {z.text}
                </li>
              ))}
            </ul>
            <p className="nsh__meta">Der Fernseher zeigt das volle Protokoll. Nochmal startet der TV.</p>
          </section>
        ) : null}

        {hinweis ? (
          <p className="nsh__fehler" role="alert" data-ns-fehler>
            {hinweis}
          </p>
        ) : null}
      </main>

      {/* --- Zone 3: Geheimes Dossier nur beim Gedrückthalten --- */}
      <footer className="nsh__fuss">
        {sicht.status === "ENDE" ? (
          <p className="nsh__fusshinweis">Runde beendet. Das Dossier bleibt geschlossen.</p>
        ) : (
          <button
            type="button"
            className={`nsh__halten${dossierOffen ? " is-offen" : ""}`}
            data-ns-dossier-halten
            aria-label="Dossier halten und ansehen – loslassen zum Schließen"
            onPointerDown={(event) => {
              armKlang();
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                // Ohne Capture funktioniert es auch über die Zeigerereignisse.
              }
              halteButton(true);
            }}
            onPointerUp={() => halteButton(false)}
            onPointerCancel={() => halteButton(false)}
            onLostPointerCapture={() => halteButton(false)}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                armKlang();
                halteButton(true);
              }
            }}
            onKeyUp={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                halteButton(false);
              }
            }}
            onBlur={() => halteButton(false)}
          >
            <AbzeichenSymbol size={22} /> Dossier halten
          </button>
        )}
      </footer>

      {dossierOffen ? (
        <div
          ref={dossierRef}
          className={`nsh__dossier${reduziert ? " is-ruhig" : ""}`}
          data-ns-dossier
          data-offen="1"
          role="dialog"
          aria-label="Geheimes Dossier"
          data-test-dialog={testDialog === "dossier" ? "dossier" : undefined}
        >
          <div className={`nsh__dossierkarte${me.rolle === "SABOTEUR" ? " is-saboteur" : ""}`} aria-hidden="true" />
          <div className="nsh__dossierinhalt">
            <p className="nsh__kicker">Geheimes Dossier · {me.name}</p>
            <p
              className={`nsh__rolle${me.rolle === "SABOTEUR" ? " is-saboteur" : ""}`}
              data-ns-dossier-rolle={me.rolle}
            >
              {me.rolle === "SABOTEUR" ? (
                <>
                  <RissSymbol size={30} /> Saboteur
                </>
              ) : (
                <>
                  <AbzeichenSymbol size={30} /> Loyalist
                </>
              )}
            </p>

            {me.rolle === "LOYALIST" ? (
              <>
                <p className="nsh__dossierlabel">Dein Hinweis{me.hinweise.length > 1 ? "e" : ""}</p>
                <ul className="nsh__hinweise">
                  {me.hinweise.map((h) => (
                    <li key={h.id} data-ns-hinweis>
                      {h.textKurz}
                    </li>
                  ))}
                </ul>
                <p className="nsh__dossiertipp">
                  Teilt eure Hinweise mündlich. Zusammen ergeben sie genau einen Code.
                </p>
              </>
            ) : (
              <>
                <p className="nsh__dossierlabel">Dein geheimer Auftrag</p>
                <p className="nsh__auftrag" data-ns-auftrag>
                  {me.auftrag?.textKurz ?? "Sorge für einen Saboteur-Sieg."}
                </p>
                <p className="nsh__dossiertipp">{me.auftrag?.text}</p>
                <p className="nsh__dossiertipp">
                  Du hast keinen Hinweis. Lass andere falsch eingeben, oder gib selbst falsch ein. Lass dich nicht
                  entlarven.
                </p>
              </>
            )}

            <p className="nsh__dossierschluss">Loslassen zum Schließen</p>
            <button
              ref={dossierZuRef}
              type="button"
              className="nsh__dossierzu"
              data-ns-dossier-close
              onClick={() => setDossierOffen(false)}
            >
              Schließen
            </button>
          </div>
        </div>
      ) : null}

      <SpielBuehne
        spiel="nullstunde"
        handy
        zustand={sicht.status === "LOBBY" ? "IDLE" : sicht.phase === "TRESOR_ACTIVE" ? "AKTION" : sicht.status === "ENDE" ? "SIEG_FREUDE" : "AKTIV_BEREIT"}
        ticken={sicht.status === "RUNNING" && sicht.phase === "TRESOR_ACTIVE" && restS <= 10}
        impuls={nsImpuls}
        sieg={sicht.status === "ENDE"}
      />
    </div>
  );
}
