"use client";

import { useCallback, useEffect, useState } from "react";
import {
  VORLAGE_BELOHNUNGEN,
  VORLAGE_PAKETE,
  VORLAGE_ROOMS,
  VORLAGE_SONNTAG_KEY,
} from "@/lib/vorlagen/catalog";

interface Stand {
  pakete: string[];
  aufgaben: string[];
  belohnungen: string[];
  sonntag: boolean;
  updatedAt: string;
}

interface Antwort {
  stand: Stand;
  anzahl: { pakete: number; aufgaben: number; belohnungen: number };
}

const LEER: Stand = { pakete: [], aufgaben: [], belohnungen: [], sonntag: false, updatedAt: "" };

export default function VorlagenWaehler() {
  const [stand, setStand] = useState<Stand>(LEER);
  const [pakete, setPakete] = useState<Set<string>>(new Set());
  const [belohnungen, setBelohnungen] = useState<Set<string>>(new Set());
  const [sonntag, setSonntag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState("");

  const anwenden = useCallback((antwort: Antwort) => {
    setStand(antwort.stand);
  }, []);

  useEffect(() => {
    let aktiv = true;
    fetch("/api/vorlagen", { cache: "no-store" })
      .then((res) => res.json() as Promise<Antwort>)
      .then((data) => {
        if (aktiv) anwenden(data);
      })
      .catch(() => {
        if (aktiv) setMeldung("Vorlagen konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [anwenden]);

  const toggle = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) => {
    setter((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const alleWaehlen = () => {
    setPakete(new Set(VORLAGE_PAKETE.map((pkg) => pkg.key)));
    setBelohnungen(new Set(VORLAGE_BELOHNUNGEN.map((reward) => reward.key)));
    setSonntag(true);
  };

  const einspielen = async () => {
    setBusy(true);
    setMeldung("");
    try {
      const res = await fetch("/api/vorlagen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pakete: [...pakete],
          belohnungen: [...belohnungen],
          sonntag,
        }),
      });
      const data = (await res.json()) as Antwort;
      anwenden(data);
      setMeldung("Vorlagen eingespielt.");
    } catch {
      setMeldung("Einspielen hat nicht geklappt. Bitte noch einmal versuchen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="vorlagen">
      <header className="vorlagen__kopf">
        <h1 className="vorlagen__titel">Vorlagen</h1>
        <p className="vorlagen__text">Wähle Aufgabenpakete, Belohnungen und den Sonntagsrückblick.</p>
      </header>

      <section className="vorlagen__stand" aria-label="Eingespielter Stand">
        <span>
          Pakete: <strong data-vorlage-anzahl-pakete>{stand.pakete.length}</strong>
        </span>
        <span>
          Aufgaben: <strong data-vorlage-anzahl-aufgaben>{stand.aufgaben.length}</strong>
        </span>
        <span>
          Belohnungen: <strong data-vorlage-anzahl-belohnungen>{stand.belohnungen.length}</strong>
        </span>
      </section>

      <div className="vorlagen__aktionen">
        <button type="button" className="vorlagen__knopf vorlagen__knopf--leise" data-vorlage-alle onClick={alleWaehlen}>
          Alle wählen
        </button>
        <button
          type="button"
          className="vorlagen__knopf"
          data-vorlage-einspielen
          disabled={busy}
          onClick={() => void einspielen()}
        >
          {busy ? "Wird eingespielt …" : "Auswahl einspielen"}
        </button>
      </div>
      {meldung ? (
        <p className="vorlagen__meldung" role="status" data-vorlage-meldung>
          {meldung}
        </p>
      ) : null}

      {VORLAGE_ROOMS.map((room) => (
        <section key={room.id} className="vorlagen__gruppe">
          <h2 className="vorlagen__gruppentitel">{room.label}</h2>
          <ul className="vorlagen__liste">
            {VORLAGE_PAKETE.filter((pkg) => pkg.room === room.id).map((pkg) => {
              const da = stand.pakete.includes(pkg.key);
              return (
                <li key={pkg.key}>
                  <label className={`vorlagen__zeile${da ? " is-da" : ""}`}>
                    <input
                      type="checkbox"
                      checked={pakete.has(pkg.key)}
                      disabled={da}
                      data-vorlage-option={pkg.key}
                      onChange={() => toggle(setPakete, pkg.key)}
                    />
                    <span className="vorlagen__name">{pkg.title}</span>
                    <span className="vorlagen__meta">
                      {pkg.task.points} Punkte · {pkg.task.minutes} Min
                      {pkg.task.photo ? " · Foto" : ""}
                      {da ? " · eingespielt" : ""}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className="vorlagen__gruppe">
        <h2 className="vorlagen__gruppentitel">Belohnungen</h2>
        <ul className="vorlagen__liste">
          {VORLAGE_BELOHNUNGEN.map((reward) => {
            const da = stand.belohnungen.includes(reward.key);
            return (
              <li key={reward.key}>
                <label className={`vorlagen__zeile${da ? " is-da" : ""}`}>
                  <input
                    type="checkbox"
                    checked={belohnungen.has(reward.key)}
                    disabled={da}
                    data-vorlage-belohnung={reward.key}
                    onChange={() => toggle(setBelohnungen, reward.key)}
                  />
                  <span className="vorlagen__name">{reward.title}</span>
                  <span className="vorlagen__meta">
                    {reward.cost} Punkte{da ? " · eingespielt" : ""}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="vorlagen__gruppe">
        <h2 className="vorlagen__gruppentitel">Sonntagsrückblick</h2>
        <label className={`vorlagen__zeile${stand.sonntag ? " is-da" : ""}`}>
          <input
            type="checkbox"
            checked={sonntag || stand.sonntag}
            disabled={stand.sonntag}
            data-vorlage-sonntag={VORLAGE_SONNTAG_KEY}
            onChange={() => setSonntag((value) => !value)}
          />
          <span className="vorlagen__name">Sonntagsrückblick</span>
          <span className="vorlagen__meta">
            Folie am TV und Seite am Handy{stand.sonntag ? " · eingespielt" : ""}
          </span>
        </label>
      </section>
    </div>
  );
}
