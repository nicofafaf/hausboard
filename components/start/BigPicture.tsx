"use client";

/**
 * Runde 61: Die Startseite als Big-Picture-Bühne (Design-Bibel, Abschnitt 2).
 * Oben die fünf Bereiche, darunter zwei Kartenreihen mit den 14 eigenen
 * Kartenmotiven, dahinter die Kunst der aktiven Karte mit 22 % Deckkraft,
 * unten die Fußzeile mit den nächsten Tasten. Fokus zuerst auf der ersten
 * Karte; Pfeiltasten und Tab gehen weiter, Enter öffnet.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

interface Karte {
  slug: string;
  titel: string;
  hinweis: string;
  href: string;
  /** Kartenmotiv 3:4 (768 × 1024). */
  art: string;
  /** Hintergrundkunst: Keyart 16:9, sonst das Kartenmotiv selbst. */
  bg: string;
}

const BEREICHE = [
  { label: "Heute", href: "/", aktiv: true },
  { label: "Essen", href: "/essen", aktiv: false },
  { label: "Haus", href: "/haus", aktiv: false },
  { label: "TV", href: "/fernbedienung", aktiv: false },
  { label: "Spiele", href: "/bereich/spiele", aktiv: false },
];

const HAUPT: Karte[] = [
  {
    slug: "start",
    titel: "Start",
    hinweis: "Zu Hause",
    href: "/",
    art: "/art/karten/start-v1.svg",
    bg: "/art/keyart/start-v1.svg",
  },
  {
    slug: "heute",
    titel: "Heute",
    hinweis: "Was ansteht",
    href: "/tag",
    art: "/art/karten/heute-v1.svg",
    bg: "/art/keyart/heute-v1.svg",
  },
  {
    slug: "woche",
    titel: "Woche",
    hinweis: "Der Plan",
    href: "/woche",
    art: "/art/karten/woche-v1.svg",
    bg: "/art/karten/woche-v1.svg",
  },
  {
    slug: "essen",
    titel: "Essen",
    hinweis: "Gerichte",
    href: "/essen",
    art: "/art/karten/essen-v1.svg",
    bg: "/art/keyart/essen-v1.svg",
  },
  {
    slug: "haus",
    titel: "Haus",
    hinweis: "Räume",
    href: "/haus",
    art: "/art/karten/haus-v1.svg",
    bg: "/art/keyart/haus-v1.svg",
  },
  {
    slug: "tv",
    titel: "TV",
    hinweis: "Fernsehen",
    href: "/fernbedienung",
    art: "/art/karten/tv-v1.svg",
    bg: "/art/keyart/tv-v1.svg",
  },
  {
    slug: "spiele",
    titel: "Spiele",
    hinweis: "Spielrunden",
    href: "/bereich/spiele",
    art: "/art/karten/spiele-v1.svg",
    bg: "/art/keyart/spiele-v1.svg",
  },
  {
    slug: "familieparty",
    titel: "FamilieParty",
    hinweis: "Runde starten",
    href: "/familieparty",
    art: "/art/karten/familieparty-v1.svg",
    bg: "/art/karten/familieparty-v1.svg",
  },
  {
    slug: "personen",
    titel: "Personen",
    hinweis: "Wer da ist",
    href: "/personen",
    art: "/art/karten/personen-v1.svg",
    bg: "/art/karten/personen-v1.svg",
  },
];

const WEITERE: Karte[] = [
  {
    slug: "einkauf",
    titel: "Einkauf",
    hinweis: "Einkaufsliste",
    href: "/einkauf",
    art: "/art/karten/einkauf-v1.svg",
    bg: "/art/karten/einkauf-v1.svg",
  },
  {
    slug: "kisten",
    titel: "Kisten",
    hinweis: "Wochenpacks",
    href: "/essen/kisten",
    art: "/art/karten/kisten-v1.svg",
    bg: "/art/karten/kisten-v1.svg",
  },
  {
    slug: "muell",
    titel: "Müll",
    hinweis: "Termine",
    href: "/muell",
    art: "/art/karten/muell-v1.svg",
    bg: "/art/karten/muell-v1.svg",
  },
  {
    slug: "verlauf",
    titel: "Verlauf",
    hinweis: "Erledigt",
    href: "/verlauf",
    art: "/art/karten/verlauf-v1.svg",
    bg: "/art/karten/verlauf-v1.svg",
  },
  {
    slug: "mehr",
    titel: "Mehr",
    hinweis: "Alles weitere",
    href: "/mehr",
    art: "/art/karten/mehr-v1.svg",
    bg: "/art/karten/mehr-v1.svg",
  },
];

const ALLE: Karte[] = [...HAUPT, ...WEITERE];

export default function BigPicture() {
  // Index in ALLE; 0 ist die erste Karte (Heute).
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const karte = ALLE[aktiv];

  // Fokus zuerst: Die erste Karte ist beim Laden aktiv und hat den Fokus.
  useEffect(() => {
    const el = refs.current[0];
    if (el) el.focus({ preventScroll: true });
  }, []);

  function geheZu(index: number) {
    const n = (index + ALLE.length) % ALLE.length;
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

  function karteHtml(k: Karte) {
    const index = ALLE.indexOf(k);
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
  }

  return (
    <main className="bp" data-bp-root data-bp-active={karte.slug} onKeyDown={beiTaste}>
      <div className="bp__backdrop" aria-hidden="true">
        <div className="bp__bg" data-bp-bg key={karte.bg}>
          <img className="bp__bgimg" src={karte.bg} alt="" decoding="async" />
        </div>
        <div className="bp__scrim" />
      </div>

      <header className="bp__top">
        <h1 className="bp__sr">Start</h1>
        <nav className="bp__tabs" aria-label="Bereiche">
          {BEREICHE.map((b) => (
            <Link
              key={b.href}
              href={b.href}
              className={b.aktiv ? "bp__tab is-current" : "bp__tab"}
              aria-current={b.aktiv ? "page" : undefined}
            >
              {b.label}
            </Link>
          ))}
        </nav>
      </header>

      <div className="bp__stage">
        <section className="bp__row" aria-label="Hauptbereiche">
          <h2 className="bp__sr">Hauptbereiche</h2>
          <ul className="bp__rowlist" role="list">
            {HAUPT.map(karteHtml)}
          </ul>
        </section>
        <section className="bp__row" aria-label="Weitere">
          <h2 className="bp__sr">Weitere</h2>
          <ul className="bp__rowlist" role="list">
            {WEITERE.map(karteHtml)}
          </ul>
        </section>
      </div>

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
