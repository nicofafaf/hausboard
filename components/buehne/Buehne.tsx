"use client";

/**
 * Runde 61/62: Gemeinsame Big-Picture-Bühne für Start und Bereichsseiten.
 * Oben die schmale Bereichsleiste, darunter Kartenreihen mit den eigenen
 * Kartenmotiven, dahinter die Kunst der aktiven Karte mit 22 % Deckkraft,
 * unten die Fußzeile mit den nächsten Tasten. Fokus zuerst auf Karte eins;
 * Pfeiltasten gehen mit Umlauf weiter, Tab geht nativ, Enter öffnet.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AREAS, areaFor, type AreaId } from "@/lib/shell/areas";
import "./buehne.css";

export interface BuehneKarte {
  slug: string;
  titel: string;
  hinweis: string;
  href: string;
  /** Kartenmotiv 3:4 (768 × 1024). */
  art: string;
  /** Hintergrundkunst der aktiven Karte (Keyart 16:9 oder Bereichsmotiv). */
  bg: string;
}

export interface BuehneReihe {
  titel: string;
  karten: BuehneKarte[];
}

/** Die Tabs kommen aus dem Bereichsmodell; „tv“ und „essen“ sind alte Namen. */
export type Bereich = AreaId | "tv" | "essen" | "mehr";

const BEREICHE: Array<{ key: Bereich; label: string; href: string }> = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area) => ({ key: area.id as Bereich, label: area.title, href: area.href }));

const MEHR_TAB = { key: "mehr" as Bereich, label: "Mehr", href: "/mehr" };

function titelFor(bereich: Bereich): string {
  if (bereich === "mehr") return "Mehr";
  if (bereich === "tv") return "TV";
  if (bereich === "essen") return "Küche";
  return areaFor(bereich).title;
}

export default function Buehne({ bereich, reihen }: { bereich: Bereich; reihen: BuehneReihe[] }) {
  const currentTab: Bereich = bereich === "essen" ? "kueche" : bereich;
  const tabs = currentTab === "mehr" ? [...BEREICHE, MEHR_TAB] : BEREICHE;
  const alle = reihen.flatMap((reihe) => reihe.karten);

  // Index in der flachen Kartenliste; 0 ist die erste Karte.
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const karte = alle[Math.min(aktiv, Math.max(alle.length - 1, 0))];

  // Fokus zuerst: Die erste Karte ist beim Laden aktiv und hat den Fokus.
  useEffect(() => {
    const el = refs.current[0];
    if (el) el.focus({ preventScroll: true });
  }, []);

  function geheZu(index: number) {
    if (alle.length === 0) return;
    const n = (index + alle.length) % alle.length;
    setAktiv(n);
    const el = refs.current[n];
    if (el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      geheZu(aktiv + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      geheZu(aktiv - 1);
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
    <main className="bp" data-bp-root data-bp-active={karte?.slug ?? ""} onKeyDown={beiTaste}>
      <div className="bp__backdrop" aria-hidden="true">
        <div className="bp__bg" data-bp-bg key={karte?.bg ?? ""}>
          <img className="bp__bgimg" src={karte?.bg ?? ""} alt="" decoding="async" />
        </div>
        <div className="bp__scrim" />
      </div>

      <header className="bp__top">
        <h1 className="bp__sr">{titelFor(bereich)}</h1>
        <nav className="bp__tabs" aria-label="Bereiche">
          {tabs.map((b) => {
            const istCurrent = b.key === currentTab;
            return (
              <Link
                key={b.href}
                href={b.href}
                className={istCurrent ? "bp__tab is-current" : "bp__tab"}
                aria-current={istCurrent ? "page" : undefined}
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
