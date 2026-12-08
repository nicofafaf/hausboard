"use client";

/**
 * Hauptmenü von FamilieParty: Keyart, Titel und genau vier Einträge.
 *
 * Bedienung: eine `<nav>` mit einer Liste aus echten Links (kein ARIA-Menü),
 * weil Links mit roving tabindex und Pfeiltasten sauber funktionieren und
 * Screenreader die Ziele als Navigation ansagen. Genau ein Link ist per Tab
 * erreichbar; Pfeil hoch/runter, Home und End verschieben den Fokus mit
 * Wrap-around, Enter folgt dem Link wie bei jedem Link üblich.
 *
 * Farben und Strichstärken kommen ausschließlich aus `lib/familieparty/design.ts`
 * und werden hier als CSS-Variablen gesetzt; das CSS-Modul enthält keinen
 * eigenen Hex-Wert.
 */
import Link from "next/link";
import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { FP_PALETTE, FP_PHOTOS, FP_STROKE } from "@/lib/familieparty/design";
import styles from "./FamiliePartyMainMenu.module.css";

interface MenuEntry {
  href: string;
  label: string;
  hint: string;
  /** Screenreader hört Label und Ziel in einem Satz. */
  ariaLabel: string;
}

const ENTRIES: readonly MenuEntry[] = [
  {
    href: "/familieparty#fp-start",
    label: "Partie starten",
    hint: "Modus, Dauer und Spielerzahl wählen",
    ariaLabel: "Partie starten – Modus, Dauer und Spielerzahl wählen",
  },
  {
    href: "/familieparty#fp-uebung",
    label: "Übungsrunde",
    hint: "Schleusenwärter, Glockentakt, Basstakt, Blitzduell, Blindstopp",
    ariaLabel:
      "Übungsrunde – Schleusenwärter, Glockentakt, Basstakt, Blitzduell und Blindstopp ohne Einsatz probieren",
  },
  {
    href: "/bereich/charaktere",
    label: "Figuren",
    hint: "Figur für den Abend ansehen und ändern",
    ariaLabel: "Figuren – deine Figur für den Abend ansehen und ändern",
  },
  {
    href: "/bereich/spiele",
    label: "Bibliothek",
    hint: "Alle Spiele, Räume und Regeln",
    ariaLabel: "Bibliothek – alle Spiele, Räume und Regeln im Überblick",
  },
];

const themeVars = {
  "--fp-ink": FP_PALETTE.ink,
  "--fp-ink-raised": FP_PALETTE.inkRaised,
  "--fp-ink-card": FP_PALETTE.inkCard,
  "--fp-brass": FP_PALETTE.brass,
  "--fp-brass-deep": FP_PALETTE.brassDeep,
  "--fp-brass-bright": FP_PALETTE.brassBright,
  "--fp-cream": FP_PALETTE.cream,
  "--fp-cream-muted": FP_PALETTE.creamMuted,
  "--fp-teal": FP_PALETTE.teal,
  "--fp-teal-deep": FP_PALETTE.tealDeep,
  "--fp-stroke-hair": `${FP_STROKE.hair}px`,
} as CSSProperties;

export default function FamiliePartyMainMenu() {
  const [active, setActive] = useState(0);
  const [heroFailed, setHeroFailed] = useState(false);
  /** Erst nach `onLoad` sichtbar: ohne Datei kein sichtbarer Alt-Text im Hero. */
  const [heroLoaded, setHeroLoaded] = useState(false);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);

  const focusEntry = useCallback((index: number) => {
    const count = ENTRIES.length;
    const next = ((index % count) + count) % count;
    setActive(next);
    links.current[next]?.focus();
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLUListElement>) => {
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        focusEntry(active + 1);
        return;
      }
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        focusEntry(active - 1);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        focusEntry(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        focusEntry(ENTRIES.length - 1);
      }
    },
    [active, focusEntry],
  );

  return (
    <section className={styles.menu} style={themeVars} aria-labelledby="fp-mainmenu-title">
      <div className={styles.hero}>
        <div className={styles.heroArt} aria-hidden="true" />
        {heroFailed ? null : (
          <img
            className={`${styles.heroImage} ${heroLoaded ? styles.heroImageLoaded : ""}`}
            src={FP_PHOTOS.hero}
            alt="Abendliche Stadtansicht mit Weinbergen, Fluss und Figuren auf dem Weg – Keyart zu FamilieParty"
            width={1392}
            height={752}
            decoding="async"
            onLoad={() => setHeroLoaded(true)}
            onError={() => setHeroFailed(true)}
          />
        )}
        <div className={styles.heroScrim} aria-hidden="true" />
        <div className={styles.heroText}>
          <p className={styles.kicker}>HausBoard · Partyspiel</p>
          <h1 className={styles.title} id="fp-mainmenu-title">
            FamilieParty
          </h1>
          <p className={styles.lead}>
            Eine Stadt, 20 Felder, ein Abend. Ihr zieht von der Neckarsulmer Altstadt bis zur
            Schleuse Horkheim, sammelt Schlüssel und haltet die Laterne.
          </p>
        </div>
      </div>

      <nav className={styles.nav} aria-label="FamilieParty Hauptmenü">
        <ul className={styles.list} onKeyDown={onKeyDown}>
          {ENTRIES.map((entry, index) => (
            <li key={entry.href} className={styles.item}>
              <Link
                ref={(element) => {
                  links.current[index] = element;
                }}
                className={styles.link}
                href={entry.href}
                aria-label={entry.ariaLabel}
                tabIndex={index === active ? 0 : -1}
                onFocus={() => setActive(index)}
              >
                <span className={styles.number} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className={styles.body}>
                  <strong className={styles.label}>{entry.label}</strong>
                  <small className={styles.hint}>{entry.hint}</small>
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
