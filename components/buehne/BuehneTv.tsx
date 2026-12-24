"use client";

/**
 * Runde 63: TV-Variante der Big-Picture-Bühne für /tv und /tv/buehne.
 * Nutzt die gemeinsamen Bausteine aus buehne.css (Klassen .bp*) und die
 * Typen aus Buehne.tsx. Dazu kommen die TV-Regeln aus buehne-tv.css:
 * volle Fläche ohne Scrollen, Text ab 28 px, Ziele ab 56 px, Leiste mit den
 * fünf Bereichen, Autocycle alle 45 s mit Pause bei jeder Berührung oder
 * Taste, und ohne prefers-reduced-motion läuft der Autocycle nicht.
 */
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { BuehneReihe } from "./Buehne";
import "./buehne.css";
import "./buehne-tv.css";

export const AUTOCYCLE_MS = 45_000;

export type TvBereich = "heute" | "essen" | "haus" | "tv" | "spiele";

const TV_TABS: Array<{ key: TvBereich; label: string; href: string }> = [
  { key: "heute", label: "Heute", href: "/tv" },
  { key: "essen", label: "Essen", href: "/tv/essen" },
  { key: "haus", label: "Haus", href: "/tv/haus" },
  { key: "tv", label: "TV", href: "/tv/uebersicht" },
  { key: "spiele", label: "Spiele", href: "/tv/spiele" },
];

const TITEL: Record<TvBereich, string> = {
  heute: "TV",
  essen: "Essen",
  haus: "Haus",
  tv: "TV",
  spiele: "Spiele",
};

export default function BuehneTv({
  bereich,
  reihen,
}: {
  bereich: TvBereich;
  reihen: BuehneReihe[];
}) {
  const alle = reihen.flatMap((reihe) => reihe.karten);

  const [aktiv, setAktiv] = useState(0);
  const [reduziert, setReduziert] = useState(false);
  // Zählt jede Berührung oder Taste; ein neuer Wert setzt den 45-s-Timer neu.
  const [runde, setRunde] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const karte = alle[Math.min(aktiv, Math.max(alle.length - 1, 0))];

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Fokus zuerst auf Karte eins; reduced motion überwachen.
  useEffect(() => {
    const el = refs.current[0];
    if (el) el.focus({ preventScroll: true });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduziert(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  const geheZu = useCallback(
    (index: number) => {
      if (alle.length === 0) return;
      const n = ((index % alle.length) + alle.length) % alle.length;
      aktivRef.current = n;
      setAktiv(n);
      const el = refs.current[n];
      if (el) el.focus({ preventScroll: true });
    },
    [alle.length],
  );

  // Autocycle: nach 45 s rückt die aktive Karte eine weiter (mit Umlauf).
  // Jede Änderung von aktiv oder runde beginnt den Timer neu.
  useEffect(() => {
    if (reduziert || alle.length < 2) return;
    const id = window.setTimeout(() => {
      if (document.visibilityState === "hidden") return;
      geheZu(aktivRef.current + 1);
    }, AUTOCYCLE_MS);
    return () => window.clearTimeout(id);
  }, [reduziert, runde, aktiv, geheZu, alle.length]);

  // Pause bei Berührung oder Tastendruck: Timer neu stellen.
  useEffect(() => {
    const reset = () => setRunde((n) => n + 1);
    const opts: AddEventListenerOptions = { passive: true };
    window.addEventListener("keydown", reset, true);
    window.addEventListener("pointerdown", reset, true);
    window.addEventListener("pointermove", reset, opts);
    window.addEventListener("touchstart", reset, opts);
    window.addEventListener("wheel", reset, opts);
    return () => {
      window.removeEventListener("keydown", reset, true);
      window.removeEventListener("pointerdown", reset, true);
      window.removeEventListener("pointermove", reset, opts);
      window.removeEventListener("touchstart", reset, opts);
      window.removeEventListener("wheel", reset, opts);
    };
  }, []);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      geheZu(aktivRef.current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      geheZu(aktivRef.current - 1);
    }
  }

  let offset = 0;
  const reihenHtml = reihen.map((reihe) => {
    const start = offset;
    offset += reihe.karten.length;
    return (
      <section key={reihe.titel} className="bp__row" aria-label={reihe.titel}>
        <h2 className="bp__sr">{reihe.titel}</h2>
        <ul className="bp__rowlist" role="list">
          {reihe.karten.map((k, i) => {
            const index = start + i;
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className="bp__item">
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "bp__card is-active" : "bp__card"}
                  data-bp-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  onFocus={() => setAktiv(index)}
                >
                  <span className="bp__frame">
                    <img
                      className="bp__img"
                      src={k.art}
                      width={768}
                      height={1024}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="bp__title">{k.titel}</span>
                  <span className="bp__hint">{k.hinweis}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );
  });

  return (
    <main
      className="bp bptv"
      data-bptv-root
      data-bptv-active={karte?.slug ?? ""}
      data-bptv-autocycle={reduziert ? "off" : "on"}
      data-bptv-ms={AUTOCYCLE_MS}
      onKeyDown={beiTaste}
    >
      <div className="bp__backdrop" aria-hidden="true">
        <div className="bp__bg" data-bp-bg key={karte?.bg ?? ""}>
          <img className="bp__bgimg" src={karte?.bg ?? ""} alt="" decoding="async" />
        </div>
        <div className="bp__scrim" />
      </div>

      <header className="bp__top">
        <h1 className="bp__sr">{TITEL[bereich]}</h1>
        <nav className="bp__tabs" aria-label="Bereiche">
          {TV_TABS.map((b) => {
            const istCurrent = b.key === bereich;
            return (
              <Link
                key={b.key}
                href={b.href}
                className={istCurrent ? "bp__tab is-current" : "bp__tab"}
                aria-current={istCurrent ? "page" : undefined}
                data-bptv-tab={b.key}
              >
                {b.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="bp__stage">{reihenHtml}</div>

      <footer className="bp__foot" data-bp-foot>
        <span className="bp__keygroup">
          <kbd className="bp__key">←</kbd>
          <kbd className="bp__key">→</kbd>
          <span>wählen</span>
        </span>
        <span className="bp__keygroup">
          <kbd className="bp__key">Enter</kbd>
          <span>öffnen</span>
        </span>
      </footer>
    </main>
  );
}
