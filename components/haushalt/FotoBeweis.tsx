"use client";

/**
 * W4.9 Foto-Beweis: optionales Foto an einer Aufgabe. Die Datei wird auf dem
 * Gerät verkleinert und nur lokal gespeichert (IndexedDB, sonst localStorage).
 * Kein Upload, kein Netz. In der Aufgabe steht eine kleine Vorschau; ein Tipp
 * öffnet das Bild groß. Schließen per Tipp auf den Rand, Knopf oder Escape.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FOTO_BEWEIS_DB,
  FOTO_BEWEIS_QUALITAET,
  FOTO_BEWEIS_STORE,
  fotoAlt,
  fotoSchluessel,
  pruefeBilddatei,
  zielMasse,
} from "@/lib/haushalt/fotoBeweis";
import "./foto-beweis.css";

function idbOeffnen(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const anfrage = indexedDB.open(FOTO_BEWEIS_DB, 1);
      anfrage.onupgradeneeded = () => {
        const db = anfrage.result;
        if (!db.objectStoreNames.contains(FOTO_BEWEIS_STORE)) {
          db.createObjectStore(FOTO_BEWEIS_STORE);
        }
      };
      anfrage.onsuccess = () => resolve(anfrage.result);
      anfrage.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function leseFoto(schluessel: string): Promise<string | null> {
  const db = await idbOeffnen();
  if (!db) {
    try {
      return window.localStorage.getItem(`hausboard.${schluessel}`);
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FOTO_BEWEIS_STORE, "readonly");
      const anfrage = tx.objectStore(FOTO_BEWEIS_STORE).get(schluessel);
      anfrage.onsuccess = () => {
        db.close();
        resolve(typeof anfrage.result === "string" ? anfrage.result : null);
      };
      anfrage.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function speichereFoto(schluessel: string, daten: string): Promise<boolean> {
  const db = await idbOeffnen();
  if (!db) {
    try {
      window.localStorage.setItem(`hausboard.${schluessel}`, daten);
      return true;
    } catch {
      return false;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FOTO_BEWEIS_STORE, "readwrite");
      tx.objectStore(FOTO_BEWEIS_STORE).put(daten, schluessel);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function loescheFoto(schluessel: string): Promise<void> {
  const db = await idbOeffnen();
  if (!db) {
    try {
      window.localStorage.removeItem(`hausboard.${schluessel}`);
    } catch {
      // Ohne lokale Ablage bleibt nichts zu löschen.
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FOTO_BEWEIS_STORE, "readwrite");
      tx.objectStore(FOTO_BEWEIS_STORE).delete(schluessel);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/** Liest die Datei und verkleinert sie auf dem Gerät auf die Maximal-Kante. */
function verkleinere(datei: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leser = new FileReader();
    leser.onerror = () => reject(new Error("Die Datei lässt sich nicht lesen."));
    leser.onload = () => {
      const original = typeof leser.result === "string" ? leser.result : "";
      if (!original) {
        reject(new Error("Die Datei lässt sich nicht lesen."));
        return;
      }
      const bild = new window.Image();
      bild.onerror = () => reject(new Error("Das Bild lässt sich nicht öffnen."));
      bild.onload = () => {
        try {
          const masse = zielMasse(bild.naturalWidth || bild.width, bild.naturalHeight || bild.height);
          const flaeche = document.createElement("canvas");
          flaeche.width = masse.breite;
          flaeche.height = masse.hoehe;
          const stift = flaeche.getContext("2d");
          if (!stift) {
            resolve(original);
            return;
          }
          stift.drawImage(bild, 0, 0, masse.breite, masse.hoehe);
          const klein = flaeche.toDataURL("image/jpeg", FOTO_BEWEIS_QUALITAET);
          resolve(klein.startsWith("data:image/") ? klein : original);
        } catch {
          resolve(original);
        }
      };
      bild.src = original;
    };
    leser.readAsDataURL(datei);
  });
}

export default function FotoBeweis({
  taskId,
  titel = "",
  erlauben = false,
  kompakt = false,
}: {
  taskId: string;
  titel?: string;
  /** Foto anhängen oder entfernen erlaubt (nicht bei Gästen und nicht in der Rückschau). */
  erlauben?: boolean;
  kompakt?: boolean;
}) {
  const schluessel = fotoSchluessel(taskId);
  const [foto, setFoto] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [offen, setOffen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [schild, setSchild] = useState("Foto anhängen");
  const [hinweis, setHinweis] = useState<string | null>(null);
  const eingabeRef = useRef<HTMLInputElement>(null);
  const grossRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let aktiv = true;
    void leseFoto(schluessel).then((daten) => {
      if (!aktiv) return;
      setFoto(daten);
      setGeladen(true);
      setSchild(daten ? "Foto ändern" : "Foto anhängen");
    });
    return () => {
      aktiv = false;
    };
  }, [schluessel]);

  const schliessen = useCallback(() => setOffen(false), []);

  useEffect(() => {
    if (!offen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") schliessen();
    };
    window.addEventListener("keydown", onKey);
    grossRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", onKey);
  }, [offen, schliessen]);

  async function beiDatei(event: React.ChangeEvent<HTMLInputElement>) {
    const datei = event.target.files?.[0];
    event.target.value = "";
    if (!datei) return;
    const problem = pruefeBilddatei(datei);
    if (problem) {
      setFehler(problem);
      return;
    }
    setFehler(null);
    setBusy(true);
    try {
      const daten = await verkleinere(datei);
      const ok = await speichereFoto(schluessel, daten);
      if (!ok) {
        setFehler("Das Foto lässt sich hier nicht speichern.");
        return;
      }
      setFoto(daten);
      setSchild("Foto ändern");
      setHinweis("Foto gespeichert.");
    } catch (error) {
      setFehler(error instanceof Error ? error.message : "Das Foto hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  async function entfernen() {
    await loescheFoto(schluessel);
    setFoto(null);
    setOffen(false);
    setSchild("Foto anhängen");
    setHinweis("Foto entfernt.");
  }

  if (!geladen) return null;
  if (!foto && !erlauben) return null;

  return (
    <div
      className={`fotobeweis${kompakt ? " fotobeweis--kompakt" : ""}`}
      data-fotobeweis={foto ? "vorhanden" : "leer"}
    >
      {foto ? (
        <button
          type="button"
          className="fotobeweis__vorschau"
          onClick={() => setOffen(true)}
          aria-label={`${fotoAlt(titel)} groß öffnen`}
          data-fotobeweis-vorschau
        >
          {/* Lokales Bild (data: oder blob:), nie vom Server. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="fotobeweis__bild" src={foto} alt={fotoAlt(titel)} />
        </button>
      ) : null}

      {erlauben ? (
        <label className={`fotobeweis__wahl${busy ? " is-busy" : ""}`}>
          <input
            ref={eingabeRef}
            className="fotobeweis__datei"
            type="file"
            accept="image/*"
            onChange={(event) => void beiDatei(event)}
            disabled={busy}
            data-fotobeweis-datei
          />
          <span className="fotobeweis__wahltext">{busy ? "Wird gespeichert" : schild}</span>
        </label>
      ) : null}

      {fehler ? (
        <p className="fotobeweis__fehler" role="alert">
          {fehler}
        </p>
      ) : null}
      {hinweis && !fehler ? (
        <p className="fotobeweis__hinweis" role="status">
          {hinweis}
        </p>
      ) : null}

      {offen && foto ? (
        <div className="fotobeweis__gross" role="presentation" onClick={schliessen}>
          <div
            className="fotobeweis__gross-panel"
            role="dialog"
            aria-modal="true"
            aria-label={fotoAlt(titel)}
            data-fotobeweis-gross
            onClick={(event) => event.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="fotobeweis__gross-bild" src={foto} alt={fotoAlt(titel)} />
            <div className="fotobeweis__gross-leiste">
              <button
                ref={grossRef}
                type="button"
                className="fotobeweis__knopf"
                onClick={schliessen}
              >
                Schließen
              </button>
              {erlauben ? (
                <button
                  type="button"
                  className="fotobeweis__knopf fotobeweis__knopf--still"
                  onClick={() => void entfernen()}
                >
                  Entfernen
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
