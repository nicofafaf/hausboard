"use client";

/**
 * W5 P12: Koch-Rad am TV. Ein Rad mit den aufgedeckten Gerichten aus dem
 * Wochenpack dreht ruhig (2,6 s) und bleibt auf einem Gericht stehen. Bei
 * prefers-reduced-motion steht das Ergebnis sofort, ohne Drehung.
 * Fernbedienung: OK/Enter dreht, Pfeile wechseln zwischen Drehen und Zurück,
 * Escape/Zurück führt zurück zum Essen-Bereich. Kein Neon, kein Blau.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KOCHRAD_DREH_MS,
  zielDrehung,
  radDrehung,
  radGewinner,
  sektorWinkel,
  zufallsZiel,
  type KochradGericht,
} from "@/lib/tv/kochrad";
import "./tv-kochrad.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const RADIUS = 204;

function punkt(winkelGrad: number, radius: number): [number, number] {
  const rad = (winkelGrad * Math.PI) / 180;
  return [Math.sin(rad) * radius, -Math.cos(rad) * radius];
}

function RadSvg({ gerichte }: { gerichte: KochradGericht[] }) {
  const anzahl = gerichte.length;
  if (anzahl === 0) return null;
  const halb = 180 / anzahl;
  return (
    <svg viewBox="-210 -210 420 420" className="tkr__svg" aria-hidden="true" focusable="false">
      <circle cx="0" cy="0" r={RADIUS + 6} fill="none" stroke="#c9a227" strokeWidth="3" opacity="0.5" />
      {anzahl === 1 ? (
        <circle cx="0" cy="0" r={RADIUS} fill="#c9a227" stroke="#c9a227" strokeWidth="3" />
      ) : (
        gerichte.map((gericht, index) => {
          const mitte = sektorWinkel(index, anzahl);
          const [x0, y0] = punkt(mitte - halb, RADIUS);
          const [x1, y1] = punkt(mitte + halb, RADIUS);
          const gerade = gericht.id.length % 2 === 0;
          return (
            <path
              key={gericht.id}
              d={`M 0 0 L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${RADIUS} ${RADIUS} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`}
              fill={gerade ? "#c9a227" : "#0b0d10"}
              stroke="#c9a227"
              strokeWidth="3"
            />
          );
        })
      )}
      {gerichte.map((gericht, index) => {
        const mitte = sektorWinkel(index, anzahl);
        const dunkel = anzahl === 1 || gericht.id.length % 2 === 0;
        return (
          <text
            key={`label-${gericht.id}`}
            data-kochrad-label={gericht.id}
            transform={`rotate(${mitte}) translate(0 -46) rotate(-90)`}
            x="0"
            y="0"
            fill={dunkel ? "#0b0d10" : "#f2efe9"}
            fontSize="28"
            fontWeight="600"
            textAnchor="start"
            dominantBaseline="middle"
          >
            {gericht.kurz}
          </text>
        );
      })}
      <circle cx="0" cy="0" r="16" fill="#c9a227" stroke="#0b0d10" strokeWidth="4" />
    </svg>
  );
}

export default function TvKochRad({ gerichte }: { gerichte: KochradGericht[] }) {
  const router = useRouter();
  const [ruhig, setRuhig] = useState(false);
  const [drehung, setDrehung] = useState(0);
  const [dreht, setDreht] = useState(false);
  const [ergebnis, setErgebnis] = useState<number | null>(null);
  const zielRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const drehenRef = useRef<HTMLButtonElement | null>(null);
  const zurueckRef = useRef<HTMLButtonElement | null>(null);
  const anzahl = gerichte.length;

  useEffect(() => {
    const abfrage = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setRuhig(Boolean(abfrage.matches));
    apply();
    abfrage.addEventListener("change", apply);
    return () => abfrage.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    drehenRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const beende = useCallback((ziel: number) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setDreht(false);
    setErgebnis(ziel);
  }, []);

  const drehen = useCallback(() => {
    if (dreht || anzahl === 0) return;
    const ziel = zufallsZiel(anzahl, ergebnis);
    zielRef.current = ziel;
    if (ruhig) {
      // Sofortiges Ergebnis ohne Drehen.
      setDrehung(zielDrehung(ziel, anzahl));
      setErgebnis(ziel);
      return;
    }
    setErgebnis(null);
    setDreht(true);
    setDrehung((aktuell) => radDrehung(aktuell, ziel, anzahl));
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => beende(ziel), KOCHRAD_DREH_MS + 120);
  }, [anzahl, beende, dreht, ergebnis, ruhig]);

  const zurueck = useCallback(() => {
    router.push("/tv/essen");
  }, [router]);

  useEffect(() => {
    function taste(event: KeyboardEvent) {
      const key = event.key;
      if (key === "Escape" || key === "Backspace" || key === "GoBack" || key === "BrowserBack" || key === "XF86Back") {
        event.preventDefault();
        event.stopPropagation();
        zurueck();
        return;
      }
      if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        const aktiv = document.activeElement;
        const next = aktiv === drehenRef.current ? zurueckRef.current : drehenRef.current;
        next?.focus({ preventScroll: true });
        return;
      }
      if (key === " " || key === "Spacebar" || key === "OK" || key === "Select") {
        event.preventDefault();
        event.stopPropagation();
        drehen();
      }
    }
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [drehen, zurueck]);

  const sieger = ergebnis !== null ? gerichte[ergebnis] : null;
  const s = sFuer(useSprache());
  const transition = dreht && !ruhig ? `transform ${KOCHRAD_DREH_MS}ms cubic-bezier(0.22, 1, 0.36, 1)` : "none";

  return (
    <section
      className="tkr"
      data-kochrad
      data-kochrad-dreht={dreht ? "true" : "false"}
      data-kochrad-ergebnis={sieger ? sieger.name : ""}
      data-kochrad-reduced={ruhig ? "true" : "false"}
      data-tv-ownkeys="true"
      aria-label={s("Koch-Rad")}
    >
      <header className="tkr__kopf">
        <h1 className="tkr__titel">{s("Koch-Rad")}</h1>
        <p className="tkr__unter">{s("Wochenpack")}</p>
      </header>

      {anzahl === 0 ? (
        <div className="tkr__leer" data-kochrad-leer>
          <p className="tkr__leer-text">{s("Kein Gericht geplant")}</p>
          <button ref={zurueckRef} type="button" className="tkr__btn" data-kochrad-zurueck onClick={zurueck}>
            {s("Zurück")}
          </button>
        </div>
      ) : (
        <div className="tkr__buehne">
          <div className="tkr__radwrap">
            <span className="tkr__zeiger" aria-hidden="true" />
            <div
              className="tkr__rad"
              role="img"
              aria-label={s("Koch-Rad mit {n} {a}", { n: anzahl, a: s(anzahl === 1 ? "Gericht" : "Gerichten") })}
              data-kochrad-rad
              style={{ transform: `rotate(${drehung}deg)`, transition }}
              onTransitionEnd={(event) => {
                if (event.propertyName !== "transform" || !dreht) return;
                const ziel = zielRef.current ?? radGewinner(drehung, anzahl);
                beende(ziel);
              }}
            >
              <RadSvg gerichte={gerichte} />
            </div>
          </div>

          <div className="tkr__seite">
            <div className="tkr__ergebnis" aria-live="polite">
              {sieger ? (
                <>
                  <p className="tkr__sieger" data-kochrad-sieger>
                    {sieger.name}
                  </p>
                  <span className="tkr__regel" aria-hidden="true" />
                  <p className="tkr__tipp" data-kochrad-tipp>
                    {s("Zutaten am Handy öffnen")}
                  </p>
                </>
              ) : (
                <p className="tkr__wartet" data-kochrad-wartet>
                  {dreht ? s("Das Rad dreht") : s("Bereit")}
                </p>
              )}
            </div>
            <div className="tkr__aktionen" role="group" aria-label={s("Aktionen")}>
              <button
                ref={drehenRef}
                type="button"
                className="tkr__btn tkr__btn--haupt"
                data-kochrad-drehen
                disabled={dreht}
                onClick={drehen}
              >
                {s("Drehen")}
              </button>
              <button ref={zurueckRef} type="button" className="tkr__btn" data-kochrad-zurueck onClick={zurueck}>
                {s("Zurück")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
