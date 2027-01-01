"use client";

/**
 * Runde 61/62: Gemeinsame Big-Picture-Bühne für Start und Bereichsseiten.
 * Oben die schmale Bereichsleiste, darunter Kartenreihen mit den eigenen
 * Kartenmotiven, dahinter die Kunst der aktiven Karte mit 22 % Deckkraft,
 * unten die Fußzeile mit den nächsten Tasten. Fokus zuerst auf Karte eins;
 * Pfeiltasten gehen mit Umlauf weiter, Tab geht nativ, Enter öffnet.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Figur from "@/components/game/juice/Figur";
import Siegel from "@/components/game/juice/Siegel";
import { AREAS, areaFor, type AreaId } from "@/lib/shell/areas";
import { bereichName } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";
import { figurFuerPlatz } from "@/lib/game/figuren";
import { spieleMoment } from "@/lib/game/juice";
import "@/components/game/juice/juice.css";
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

export default function Buehne({
  bereich,
  reihen,
  fuss,
}: {
  bereich: Bereich;
  reihen: BuehneReihe[];
  /** Ruhige Zusatzzeile in der Fußzeile, z. B. ein Beta-Hinweis. */
  fuss?: ReactNode;
}) {
  const currentTab: Bereich = bereich === "essen" ? "kueche" : bereich;
  const tabs = currentTab === "mehr" ? [...BEREICHE, MEHR_TAB] : BEREICHE;
  const alle = reihen.flatMap((reihe) => reihe.karten);
  const istSalon = bereich === "spiele";

  // W8 P1: Bereichs-Tabs und Tastenhinweise in der gewählten Sprache.
  const sprache = useSprache();

  // Index in der flachen Kartenliste; 0 ist die erste Karte.
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const karte = alle[Math.min(aktiv, Math.max(alle.length - 1, 0))];

  // Fokus zuerst: Die erste Karte ist beim Laden aktiv und hat den Fokus.
  useEffect(() => {
    const el = refs.current[0];
    if (el) el.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    };
  }, []);

  // Am Handy ist die Reihe ein Karussell mit Pflicht-Snap. Nach dem Wischen
  // wird die Karte aktiv, die links auf der Snap-Kante steht. So bleibt der
  // Fokusring auf der sichtbaren Karte und nie halb am Rand stehen.
  function beiReiheScroll(start: number, row: HTMLUListElement | null) {
    if (!row || !window.matchMedia("(max-width: 899px)").matches) return;
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const padLeft = parseFloat(getComputedStyle(row).paddingLeft) || 0;
      const kante = row.getBoundingClientRect().left + padLeft;
      let best = -1;
      let dist = Infinity;
      [...row.querySelectorAll<HTMLElement>(".bp__item")].forEach((item, i) => {
        const d = Math.abs(item.getBoundingClientRect().left - kante);
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      if (best >= 0) setAktiv(start + best);
    }, 140);
  }

  function geheZu(index: number) {
    if (alle.length === 0) return;
    const n = (index + alle.length) % alle.length;
    setAktiv(n);
    const el = refs.current[n];
    if (el) {
      el.focus({ preventScroll: true });
      // Am Handy richtet der Snap die Karte auf die linke Kante aus (42 px
      // Rand); „start“ springt direkt dorthin, ohne dass der Snap danach
      // noch nachzieht. Am TV bleibt „nearest“ schonend für volle Reihen.
      const schmal = window.matchMedia("(max-width: 899px)").matches;
      el.scrollIntoView({ block: "nearest", inline: schmal ? "start" : "nearest" });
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
        <ul
          className="bp__rowlist"
          role="list"
          onScroll={(event) => beiReiheScroll(start, event.currentTarget)}
        >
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
                  data-bp-figur={istSalon ? figurFuerPlatz(k.slug)?.id ?? "" : undefined}
                  data-bp-zustand={istSalon && figurFuerPlatz(k.slug) ? (istAktiv ? "AKTIV_BEREIT" : "IDLE") : undefined}
                  data-active={istAktiv ? "true" : "false"}
                  onFocus={() => setAktiv(index)}
                  onPointerDown={() => {
                    const figur = istSalon ? figurFuerPlatz(k.slug) : null;
                    if (figur) spieleMoment("figur", { figur: figur.id });
                  }}
                  onKeyDown={(event) => {
                    const figur = istSalon ? figurFuerPlatz(k.slug) : null;
                    if (figur && (event.key === "Enter" || event.key === " ")) {
                      spieleMoment("figur", { figur: figur.id });
                    }
                  }}
                  onClick={() => {
                    const figur = istSalon ? figurFuerPlatz(k.slug) : null;
                    if (figur) spieleMoment("aktion", { figur: figur.id });
                  }}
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
                    {istSalon && figurFuerPlatz(k.slug) ? (
                      <>
                        <span className="bp__licht" aria-hidden="true" />
                        <span className="bp__figur" aria-hidden="true">
                          <Figur
                            figur={figurFuerPlatz(k.slug)!.id}
                            zustand={istAktiv ? "AKTIV_BEREIT" : "IDLE"}
                          />
                        </span>
                        <span className="bp__siegel" aria-hidden="true">
                          <Siegel art={figurFuerPlatz(k.slug)!.siegel} groesse={22} />
                        </span>
                      </>
                    ) : null}
                  </span>
                  <span className="bp__title">{k.titel}</span>
                  <span className="bp__hint">
                    {istSalon && figurFuerPlatz(k.slug)
                      ? `${figurFuerPlatz(k.slug)!.name} · ${k.hinweis}`
                      : k.hinweis}
                  </span>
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
      className={istSalon ? "bp bp--salon" : "bp"}
      data-bp-root
      data-bp-active={karte?.slug ?? ""}
      data-bp-salon={istSalon ? "true" : undefined}
      onKeyDown={beiTaste}
    >
      <div className="bp__backdrop" aria-hidden="true">
        <div className="bp__bg" data-bp-bg key={karte?.bg ?? ""}>
          <img className="bp__bgimg" src={karte?.bg ?? ""} alt="" decoding="async" />
        </div>
        <div className="bp__scrim" />
      </div>

      <header className="bp__top">
        <h1 className="bp__sr">{bereichName(sprache, titelFor(bereich))}</h1>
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
                {bereichName(sprache, b.label)}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="bp__stage">{reihenHtml}</div>

      <footer className="bp__foot" data-bp-foot>
        {fuss ? <span className="bp__fuss">{fuss}</span> : null}
        <span className="bp__keygroup">
          <kbd className="bp__key">←</kbd>
          <kbd className="bp__key">→</kbd>
          <span>{sprache === "en" ? "select" : "wählen"}</span>
        </span>
        <span className="bp__keygroup">
          <kbd className="bp__key">Enter</kbd>
          <span>{sprache === "en" ? "open" : "öffnen"}</span>
        </span>
      </footer>
    </main>
  );
}
