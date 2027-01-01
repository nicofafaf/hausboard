"use client";

/**
 * W5.10 Bon/Kühlschrank-Foto: zwei lokale Fotos (Kassenzettel, Kühlschrank).
 * Die Datei wird auf dem Gerät verkleinert und nur lokal gespeichert
 * (IndexedDB, sonst localStorage). Kein Upload, kein Netz, keine
 * Gesichtserkennung. Kleine Vorschau, großes Bild auf Tipp.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BON_ARTEN,
  BON_FOTO_DB,
  BON_FOTO_QUALITAET,
  BON_FOTO_STORE,
  bonAlt,
  bonArtDef,
  bonFotoSchluessel,
  pruefeBilddatei,
  zielMasse,
  type BonArt,
} from "@/lib/haushalt/bonFoto";
import "./bon-foto.css";

function idbOeffnen(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const anfrage = indexedDB.open(BON_FOTO_DB, 1);
      anfrage.onupgradeneeded = () => {
        const db = anfrage.result;
        if (!db.objectStoreNames.contains(BON_FOTO_STORE)) {
          db.createObjectStore(BON_FOTO_STORE);
        }
      };
      anfrage.onsuccess = () => resolve(anfrage.result);
      anfrage.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function leseBild(schluessel: string): Promise<string | null> {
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
      const tx = db.transaction(BON_FOTO_STORE, "readonly");
      const anfrage = tx.objectStore(BON_FOTO_STORE).get(schluessel);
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

async function speichereBild(schluessel: string, daten: string): Promise<boolean> {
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
      const tx = db.transaction(BON_FOTO_STORE, "readwrite");
      tx.objectStore(BON_FOTO_STORE).put(daten, schluessel);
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

async function loescheBild(schluessel: string): Promise<void> {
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
      const tx = db.transaction(BON_FOTO_STORE, "readwrite");
      tx.objectStore(BON_FOTO_STORE).delete(schluessel);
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
          const klein = flaeche.toDataURL("image/jpeg", BON_FOTO_QUALITAET);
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

function BonBereich({ art }: { art: BonArt }) {
  const def = bonArtDef(art);
  const schluessel = bonFotoSchluessel(art);
  const [foto, setFoto] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [offen, setOffen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [schild, setSchild] = useState(`Foto ${def.label} anhängen`);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const grossRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let aktiv = true;
    void leseBild(schluessel).then((daten) => {
      if (!aktiv) return;
      setFoto(daten);
      setGeladen(true);
      if (daten) setSchild(`Foto ${def.label} ändern`);
    });
    return () => {
      aktiv = false;
    };
  }, [schluessel, def.label]);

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
      const ok = await speichereBild(schluessel, daten);
      if (!ok) {
        setFehler("Das Foto lässt sich hier nicht speichern.");
        return;
      }
      setFoto(daten);
      setSchild(`Foto ${def.label} ändern`);
      setHinweis("Foto gespeichert.");
    } catch (error) {
      setFehler(error instanceof Error ? error.message : "Das Foto hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  async function entfernen() {
    await loescheBild(schluessel);
    setFoto(null);
    setOffen(false);
    setSchild(`Foto ${def.label} anhängen`);
    setHinweis("Foto entfernt.");
  }

  if (!geladen) return null;

  return (
    <section className="bonfoto__bereich" data-bonfoto-bereich={art} data-bonfoto={foto ? "vorhanden" : "leer"}>
      <h2 className="bonfoto__titel">{def.label}</h2>
      <div className="bonfoto__zeile">
        {foto ? (
          <button
            type="button"
            className="bonfoto__vorschau"
            onClick={() => setOffen(true)}
            aria-label={`${bonAlt(art)} groß öffnen`}
            data-bonfoto-vorschau
          >
            {/* Lokales Bild (data: oder blob:), nie vom Server. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bonfoto__bild" src={foto} alt={bonAlt(art)} />
          </button>
        ) : null}
        <label className={`bonfoto__wahl${busy ? " is-busy" : ""}`}>
          <input
            className="bonfoto__datei"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) => void beiDatei(event)}
            disabled={busy}
            data-bonfoto-datei
          />
          <span className="bonfoto__wahltext">{busy ? "Wird gespeichert" : schild}</span>
        </label>
      </div>
      {fehler ? (
        <p className="bonfoto__fehler" role="alert">
          {fehler}
        </p>
      ) : null}
      {hinweis && !fehler ? (
        <p className="bonfoto__hinweis" role="status">
          {hinweis}
        </p>
      ) : null}

      {offen && foto ? (
        <div className="bonfoto__gross" role="presentation" onClick={schliessen}>
          <div
            className="bonfoto__gross-panel"
            role="dialog"
            aria-modal="true"
            aria-label={bonAlt(art)}
            data-bonfoto-gross
            onClick={(event) => event.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bonfoto__gross-bild" src={foto} alt={bonAlt(art)} />
            <div className="bonfoto__gross-leiste">
              <button ref={grossRef} type="button" className="bonfoto__knopf" onClick={schliessen}>
                Schließen
              </button>
              <button
                type="button"
                className="bonfoto__knopf bonfoto__knopf--still"
                onClick={() => void entfernen()}
              >
                Entfernen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default function BonFoto() {
  return (
    <div className="bonfoto" data-bonfoto-wrap>
      {BON_ARTEN.map((art) => (
        <BonBereich key={art.id} art={art.id} />
      ))}
    </div>
  );
}
