"use client";

/**
 * W4 P1: Ruhige Begrüßung mit der eigenen Figur (W3) beim Öffnen der
 * Handy-App und beim Start am TV. Einmal pro Gerät und Tag (TagKey in
 * localStorage), Tageszeit aus der Uhrzeit vor Ort, wegtippbar per Tipp und
 * per OK/Escape/Enter. Am TV steht die Figur groß in einer Reihe; am Handy
 * die eigene Figur.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import FigurSvg from "@/components/figur/FigurSvg";
import FigurBuehne from "@/components/figur/FigurBuehne";
import type { FigurWerte } from "@/lib/figur";
import {
  begruessungFaellig,
  begruessungSchluessel,
  grussText,
  poseFuerZeit,
  stundeInBerlin,
  tageszeitAusStunde,
  type BegruessungGeraet,
  type Tageszeit,
} from "@/lib/moments/begruessung";
import { AUFTRITT_TAG_SCHLUESSEL, begruessungVomAuftrittUeberholt } from "@/lib/start/auftritt";
import "./begruessung.css";

export interface BegruessungPerson {
  id: string;
  name: string | null;
  figur: FigurWerte | string | null;
}

export interface BegruessungProps {
  geraet: BegruessungGeraet;
  /** TagKey als Merkzettel: einmal pro Gerät und Tag. */
  tagKey: string;
  personen: BegruessungPerson[];
  /** Kennung für den Merkschlüssel (Person oder Gerät). */
  schluessel?: string | null;
  className?: string;
  /** TV blendet sich nach dieser Zeit ruhig aus; 0 = nur per Tipp. */
  autoSchliessenMs?: number;
}

export default function Begruessung({
  geraet,
  tagKey,
  personen,
  schluessel = null,
  className,
  autoSchliessenMs = 0,
}: BegruessungProps) {
  const [aktiv, setAktiv] = useState(false);
  const [zeit, setZeit] = useState<Tageszeit>("tag");
  const schliessenRef = useRef<HTMLButtonElement | null>(null);
  const schliessen = useCallback(() => setAktiv(false), []);

  useEffect(() => {
    let key: string;
    try {
      key = begruessungSchluessel(geraet, schluessel);
      // W7 P4: Lief heute schon der Startauftritt am Handy, nicht noch einmal grüßen.
      const auftrittTag = window.localStorage.getItem(AUFTRITT_TAG_SCHLUESSEL);
      if (begruessungVomAuftrittUeberholt(geraet, auftrittTag, tagKey)) {
        window.localStorage.setItem(key, tagKey);
        return;
      }
      const gespeichert = window.localStorage.getItem(key);
      if (!begruessungFaellig(gespeichert, tagKey)) return;
      window.localStorage.setItem(key, tagKey);
    } catch {
      // Ohne Speicher lieber keine Begrüßung als bei jedem Laden eine.
      return;
    }
    setZeit(tageszeitAusStunde(stundeInBerlin(new Date())));
    setAktiv(true);
  }, [geraet, schluessel, tagKey]);

  useEffect(() => {
    if (!aktiv) return;
    schliessenRef.current?.focus({ preventScroll: true });
    if (autoSchliessenMs <= 0) return;
    const id = window.setTimeout(schliessen, autoSchliessenMs);
    return () => window.clearTimeout(id);
  }, [aktiv, autoSchliessenMs, schliessen]);

  useEffect(() => {
    if (!aktiv) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " " || event.key === "OK" || event.key === "Select") {
        event.preventDefault();
        event.stopPropagation();
        schliessen();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [aktiv, schliessen]);

  if (!aktiv) return null;

  const figurPersonen = personen.filter(
    (person): person is BegruessungPerson & { figur: FigurWerte | string } => Boolean(person.figur),
  );
  const name = geraet === "tv" ? null : (figurPersonen[0]?.name ?? null);
  const text = grussText(zeit, name);
  const pose = poseFuerZeit(zeit);
  const klassen = ["begr", `begr--${geraet}`, className].filter(Boolean).join(" ");

  return (
    <div
      className={klassen}
      data-begr
      data-begr-geraet={geraet}
      data-begr-tageszeit={zeit}
      role="dialog"
      aria-label={text}
    >
      <button
        ref={schliessenRef}
        type="button"
        className="begr__flaeche"
        data-begr-schliessen
        aria-label={`${text} Schließen`}
        onClick={schliessen}
      >
        {geraet === "tv" ? (
          <span className="begr__buehne" aria-hidden="true">
            <FigurBuehne
              figuren={figurPersonen.map((person) => ({
                id: person.id,
                figur: person.figur,
                pose,
                name: person.name ?? undefined,
              }))}
              drehen={false}
              modus="svg"
            />
          </span>
        ) : (
          <span className="begr__figur" aria-hidden="true">
            {figurPersonen[0] ? <FigurSvg figur={figurPersonen[0].figur as FigurWerte} pose={pose} /> : null}
          </span>
        )}
        <span className="begr__regel" aria-hidden="true" />
        <span className="begr__text" data-begr-text>
          {text}
        </span>
      </button>
    </div>
  );
}
