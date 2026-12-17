"use client";

/**
 * Styleguide der Welle K: alle zehn Zustands- und Ereignis-Screens Z-01 bis Z-10
 * sichtbar und einzeln auslösbar. Jede Karte hat einen Demo-Schalter, der die
 * Szene neu startet. Bedienung nur mit Tastatur möglich, Fokus in Messing.
 */
import { useCallback, useState, type ReactNode } from "react";
import { Z01Laden } from "@/components/familieparty/zustand/Z01Laden";
import { Z02Verbindung } from "@/components/familieparty/zustand/Z02Verbindung";
import { Z03Rundenstart } from "@/components/familieparty/zustand/Z03Rundenstart";
import {
  Z04ZugAnkuendigung,
  type ZugRichtung,
} from "@/components/familieparty/zustand/Z04ZugAnkuendigung";
import { Z05Duell } from "@/components/familieparty/zustand/Z05Duell";
import { Z06ShopTheke } from "@/components/familieparty/zustand/Z06ShopTheke";
import {
  Z07Schluessel,
  type SchluesselArt,
} from "@/components/familieparty/zustand/Z07Schluessel";
import { Z08Podest, type PodestZeile } from "@/components/familieparty/zustand/Z08Podest";
import { Z09Silhouette } from "@/components/familieparty/zustand/Z09Silhouette";
import { Z10SpielErklaerung } from "@/components/familieparty/zustand/Z10SpielErklaerung";
import styles from "./styleguide.module.css";

const WAREN = [
  { id: "fahrkarte", name: "Fahrkarte", price: 5, effect: "Drei Felder weiter, ohne zu würfeln." },
  { id: "glueckswuerfel", name: "Glückswürfel", price: 8, effect: "Einmal einen Wurf zwischen 1 und 10 wählen." },
  { id: "brezel", name: "Brezel", price: 12, effect: "Nach dem Feld gibt es einen zusätzlichen Wurf." },
  { id: "stadtplan", name: "Stadtplan", price: 12, effect: "Beim nächsten Weg: Hauptweg oder Abkürzung." },
  { id: "schleusenmarke", name: "Schleusen-Marke", price: 15, effect: "Einmal Einlass an der Schleuse Horkheim, plus 5 Taler." },
] as const;

const PODEST: PodestZeile[] = [
  { playerId: "p:ada", name: "Ada", place: 1, finalPoints: 34, coins: 18, stars: 2, seed: "ada-1" },
  { playerId: "p:bo", name: "Bo", place: 2, finalPoints: 28, coins: 12, stars: 1, seed: "bo-2" },
  { playerId: "p:cy", name: "Cy", place: 3, finalPoints: 22, coins: 9, stars: 0, seed: "cy-3" },
  { playerId: "p:di", name: "Di", place: 4, finalPoints: 15, coins: 6, stars: 0, seed: "di-4" },
];

const SPIELE: { id: string; titel: string }[] = [
  { id: "schleusenwaerter", titel: "Schleusenwärter" },
  { id: "glockentakt", titel: "Glockentakt" },
  { id: "basstakt", titel: "Basstakt" },
  { id: "blitzduell", titel: "Blitzduell" },
  { id: "blindstopp", titel: "Blindstopp" },
  { id: "spurfolge", titel: "Spurfolge" },
  { id: "gleichklang", titel: "Gleichklang" },
  { id: "halteband", titel: "Halteband" },
  { id: "signalwechsel", titel: "Signalwechsel" },
  { id: "saatkorb", titel: "Saatkorb" },
];

function Karte({
  id,
  titel,
  text,
  steuerung,
  hoch = false,
  children,
}: {
  id: string;
  titel: string;
  text: string;
  steuerung: ReactNode;
  hoch?: boolean;
  children: ReactNode;
}) {
  return (
    <article className={styles.karte} data-screen={id}>
      <header className={styles.karteKopf}>
        <h2 className={styles.karteTitel}>
          <span>{id}</span>
          {titel}
        </h2>
        <div className={styles.steuerung}>{steuerung}</div>
      </header>
      <p className={styles.karteText}>{text}</p>
      <div className={`${styles.vorschau}${hoch ? ` ${styles.vorschauHoch}` : ""}`}>{children}</div>
    </article>
  );
}

export default function StyleguidePage() {
  const [neu, setNeu] = useState<Record<string, number>>({});
  const neuAusloesen = useCallback((id: string) => {
    setNeu((stand) => ({ ...stand, [id]: (stand[id] ?? 0) + 1 }));
  }, []);
  const schluessel = (id: string) => `${id}-${neu[id] ?? 0}`;

  const [z02Gast, setZ02Gast] = useState(false);
  const [z03Letzte, setZ03Letzte] = useState(false);
  const [z04Richtung, setZ04Richtung] = useState<ZugRichtung>("rechts");
  const [z06Kauf, setZ06Kauf] = useState<string | null>(null);
  const [z07Art, setZ07Art] = useState<SchluesselArt>("golden");
  const [z10Spiel, setZ10Spiel] = useState<(typeof SPIELE)[number]>(SPIELE[0]);
  const [z10Laeuft, setZ10Laeuft] = useState(false);

  return (
    <main className={styles.seite}>
      <header className={styles.kopf}>
        <h1>FamilieParty · Styleguide Welle K</h1>
        <p>
          Zehn Zustands- und Ereignis-Screens Z-01 bis Z-10. Jede Karte ist einzeln
          auslösbar. Tastatur: Tab wechselt den Fokus, Enter oder Leertaste löst aus.
          Der Fokusrahmen ist Messing.
        </p>
      </header>

      <div className={styles.legende} aria-label="Farben der Art Bible">
        <span className={styles.farbe}><i style={{ background: "#0b0d10" }} />Grund #0b0d10</span>
        <span className={styles.farbe}><i style={{ background: "#c9a227" }} />Messing #c9a227</span>
        <span className={styles.farbe}><i style={{ background: "#f2efe9" }} />Warmes Licht #f2efe9</span>
        <span className={styles.farbe}><i style={{ background: "#9aa3ad" }} />Sekundärgrau #9aa3ad</span>
      </div>

      <div className={styles.raster}>
        <Karte
          id="Z-01"
          titel="Ladebild"
          text="Keyart heller beschnitten, Ladebalken in Messing, Figur als Laufrad. Live am TV und im Sofortspiel."
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-01")}>
              Neu laden
            </button>
          }
        >
          <Z01Laden key={schluessel("Z-01")} fortschritt={64} />
        </Karte>

        <Karte
          id="Z-02"
          titel="Verbindungsverlust"
          text="Eigener Schirm mit Kabel-getrennt-Symbol, Countdown und Knopf „Weiter als Gast“. Live bei Offline am TV."
          hoch
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-02")}>
              Erneut trennen
            </button>
          }
        >
          {z02Gast ? (
            <div className={styles.vorschauLeer}>
              <p>Demo: Weiter als Gast. Die Runde läuft weiter.</p>
              <button
                type="button"
                className={styles.knopf}
                onClick={() => {
                  setZ02Gast(false);
                  neuAusloesen("Z-02");
                }}
              >
                Verbindung wiederherstellen
              </button>
            </div>
          ) : (
            <Z02Verbindung
              key={schluessel("Z-02")}
              auto={false}
              onWeiterAlsGast={() => setZ02Gast(true)}
              onErneut={() => neuAusloesen("Z-02")}
            />
          )}
        </Karte>

        <Karte
          id="Z-03"
          titel="Runden-Start"
          text="Animierte Karte „Runde 3 von 12“ in der Farbe des Viertels, rund zwei Sekunden. Live im Rundenstart am TV."
          steuerung={
            <>
              <button
                type="button"
                className={`${styles.knopf}${z03Letzte ? "" : ` ${styles.knopfAktiv}`}`}
                onClick={() => {
                  setZ03Letzte(false);
                  neuAusloesen("Z-03");
                }}
              >
                Runde 3
              </button>
              <button
                type="button"
                className={`${styles.knopf}${z03Letzte ? ` ${styles.knopfAktiv}` : ""}`}
                onClick={() => {
                  setZ03Letzte(true);
                  neuAusloesen("Z-03");
                }}
              >
                Letzte Runde
              </button>
            </>
          }
        >
          <Z03Rundenstart
            key={schluessel("Z-03")}
            runde={z03Letzte ? 12 : 3}
            gesamt={12}
            viertel={z03Letzte ? "Horkheim" : "Heilbronn"}
            viertelId={z03Letzte ? "horkheim" : "heilbronn"}
            hinweis={z03Letzte ? "Letzte Runde. Danach das Finale." : "Ada ist dran · Schlüssel, Position und Taler zählen."}
          />
        </Karte>

        <Karte
          id="Z-04"
          titel="Zug-Ankündigung"
          text="Figur rückt ins Bild, Namenszug in Messing, Zugrichtung als eigene SVG-Pfeile. Live in der Zug-Sequenz am TV."
          steuerung={
            <>
              <label>
                <span className={styles.hinweis}>Richtung </span>
                <select
                  className={styles.auswahl}
                  value={z04Richtung}
                  onChange={(event) => {
                    setZ04Richtung(event.target.value as ZugRichtung);
                    neuAusloesen("Z-04");
                  }}
                  aria-label="Zugrichtung wählen"
                >
                  <option value="rechts">Vorwärts</option>
                  <option value="links">Zurück</option>
                  <option value="vor">Geradeaus</option>
                </select>
              </label>
              <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-04")}>
                Neu einblenden
              </button>
            </>
          }
        >
          <Z04ZugAnkuendigung
            key={schluessel("Z-04")}
            name="Ada"
            schritte={4}
            richtung={z04Richtung}
            seed="ada-1"
          />
        </Karte>

        <Karte
          id="Z-05"
          titel="Duell-Screen"
          text="Zwei Porträts gegeneinander, Blitz in der Mitte, VS-Zeichen. Live im Duell und bei Blitzduell."
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-05")}>
              Duell starten
            </button>
          }
        >
          <Z05Duell
            key={schluessel("Z-05")}
            links={{ name: "Ada", seed: "ada-1" }}
            rechts={{ name: "Bo", seed: "bo-2" }}
            runde="Runde 2"
          />
        </Karte>

        <Karte
          id="Z-06"
          titel="Shop-Ansicht"
          text="Theke mit fünf Auslagen, Preis-Schildern und Kauf-Animation. Live im Shop am TV und am Handy."
          hoch
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-06")}>
              Theke neu aufbauen
            </button>
          }
        >
          <Z06ShopTheke
            key={schluessel("Z-06")}
            items={WAREN}
            coins={24}
            onDemoKauf={(id) => setZ06Kauf(id)}
          />
          {z06Kauf ? <span className={styles.hinweis}>Gekauft: {z06Kauf}</span> : null}
        </Karte>

        <Karte
          id="Z-07"
          titel="Schlüssel-Ereignis"
          text="Der vorhandene GLB-Schlüssel dreht sich ein, mit Lichtkegel und Variantenfarbe; ohne WebGL greift das eigene SVG. Live beim Schlüsselfund."
          hoch
          steuerung={
            <>
              {(["golden", "haus", "rostig"] as SchluesselArt[]).map((art) => (
                <button
                  key={art}
                  type="button"
                  className={`${styles.knopf}${z07Art === art ? ` ${styles.knopfAktiv}` : ""}`}
                  onClick={() => {
                    setZ07Art(art);
                    neuAusloesen("Z-07");
                  }}
                >
                  {art === "golden" ? "Golden" : art === "haus" ? "Haus" : "Rostig"}
                </button>
              ))}
            </>
          }
        >
          <Z07Schluessel key={schluessel(`Z-07-${z07Art}`)} variante={z07Art} menge={1} />
        </Karte>

        <Karte
          id="Z-08"
          titel="Sieger-Podest"
          text="3D-Podest mit feiernden Figuren, Thron in Messing, Plätze 1 bis 4. Live in der Siegerehrung."
          hoch
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-08")}>
              Siegerehrung neu
            </button>
          }
        >
          <Z08Podest key={schluessel("Z-08")} rows={PODEST} loesung="34 Punkte für Ada" />
        </Karte>

        <Karte
          id="Z-09"
          titel="Fallback-Silhouetten"
          text="Eigene Silhouetten für Figur, Würfel und Taler bei Modell-Ladefehler. Live im 2D-Fallback des Bretts."
          steuerung={
            <button type="button" className={styles.knopf} onClick={() => neuAusloesen("Z-09")}>
              Neu prüfen
            </button>
          }
        >
          <Z09Silhouette key={schluessel("Z-09")} />
        </Karte>

        <Karte
          id="Z-10"
          titel="Spiel-Erklärung"
          text="Zwei Sekunden Bewegtbild je Minispiel mit vorhandenem Kartenmotiv, ohne KI-Bilder. Live vor jedem Minispiel am TV."
          hoch
          steuerung={
            <button
              type="button"
              className={styles.knopf}
              onClick={() => {
                setZ10Laeuft(false);
                window.setTimeout(() => setZ10Laeuft(true), 30);
              }}
            >
              Erklärung abspielen
            </button>
          }
        >
          {z10Laeuft ? (
            <Z10SpielErklaerung
              key={`Z-10-${z10Spiel.id}`}
              gameId={z10Spiel.id}
              titel={z10Spiel.titel}
              aktiv
              dauerMs={2000}
              onEnde={() => setZ10Laeuft(false)}
            />
          ) : (
            <div className={styles.vorschauLeer}>
              <p>Spiel wählen und abspielen. Die Erklärung läuft zwei Sekunden.</p>
              <div className={styles.z10Liste}>
                {SPIELE.map((spiel) => (
                  <button
                    key={spiel.id}
                    type="button"
                    className={`${styles.knopf}${z10Spiel.id === spiel.id ? ` ${styles.knopfAktiv}` : ""}`}
                    onClick={() => {
                      setZ10Spiel(spiel);
                      setZ10Laeuft(false);
                      window.setTimeout(() => setZ10Laeuft(true), 30);
                    }}
                  >
                    {spiel.titel}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Karte>
      </div>
    </main>
  );
}
