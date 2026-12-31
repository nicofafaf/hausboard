"use client";

/**
 * TV-Seite Spiele (/tv/spiele): eine große Karte je Spiel.
 *
 * Hülle (Wortzeichen, Uhr, Datum, Titelblock, Rückweg) kommt aus TvKeyart.
 * Der Kopf ist für die Spiele-Seite neu geordnet: oben links HAUSBOARD in
 * Messing, darunter Datum und der fette Titel „Spiele“; oben rechts die
 * Uhrzeit und darunter der Pill „7 Spiele“. Darunter eine ruhige Zeile mit
 * der letzten Partie.
 *
 * In der Mitte steht genau ein Spiel groß und allein in seiner Karte
 * (#14181d, 2 px Messingrahmen, Radius 36): links Kategorie, Name, Status
 * in Messing, ein Satz Beschreibung und der Knopf „Öffnen“ mit Play-Symbol,
 * rechts das Charakterbild des Spiels aus dem Salon. Darunter sieben Punkte,
 * der aktive als breiter Messingbalken. Keine Pfeile. Pfeiltasten
 * links/rechts (Umlauf) und Wischen wechseln das Spiel, OK/Enter öffnet.
 * Kein Scrollen, kein Ton am TV, kein Leuchtschein, keine Emojis.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-spiele-start.css";

export interface SpieleKarte {
  slug: string;
  titel: string;
  kategorie: string;
  text: string;
  beschreibung: string;
  href: string;
  bild: string;
}

const BG = "/art/keyart/start/spiele-detail.jpg";
const WISCH_MIN = 48;

export default function TvSpieleStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: SpieleKarte[];
}) {
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const wischStart = useRef<number | null>(null);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Fokus zuerst auf der ersten Karte (FamilieParty).
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [karten.length],
  );

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    }
  }

  // Wischen waagerecht: links wischen zeigt das nächste Spiel, rechts das vorige.
  function beiWischStart(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    wischStart.current = event.clientX;
  }

  function beiWischEnde(event: PointerEvent<HTMLDivElement>) {
    if (wischStart.current === null) return;
    const dx = event.clientX - wischStart.current;
    wischStart.current = null;
    if (Math.abs(dx) < WISCH_MIN) return;
    setzeAktiv(aktivRef.current + (dx < 0 ? 1 : -1), true);
  }

  const aktuelle = karten[aktiv];

  return (
    <TvKeyart
      page="spiele"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={aktuelle?.slug ?? ""}
      ariaLabel="Spiele am TV"
      stageLabel="Spiele: eine große Karte je Spiel"
      stageClass="tvs--salon"
      onKeyDown={beiTaste}
    >
      <div className="tvs" data-salon-root data-salon-anzahl={karten.length}>
        <div
          className="tvs__carousel"
          data-tvs-carousel
          data-tvs-aktiv={aktuelle?.slug ?? ""}
          onPointerDown={beiWischStart}
          onPointerUp={beiWischEnde}
          onPointerCancel={() => {
            wischStart.current = null;
          }}
        >
          <div className="tvs__viewport">
            <ul
              className="tvs__row"
              role="list"
              data-anzahl={karten.length}
              style={{ transform: `translate3d(${-aktiv * 100}%, 0, 0)` }}
            >
              {karten.map((k, index) => {
                const istAktiv = index === aktiv;
                return (
                  <li
                    key={k.slug}
                    className={istAktiv ? "tvs__item is-active tvs__platz" : "tvs__item tvs__platz"}
                    data-salon-platz={k.slug}
                    data-salon-zustand={istAktiv ? "AKTIV_BEREIT" : "IDLE"}
                    aria-hidden={istAktiv ? undefined : true}
                  >
                    <Link
                      ref={(el) => {
                        refs.current[index] = el;
                      }}
                      href={k.href}
                      className={istAktiv ? "tvs__card is-active" : "tvs__card"}
                      data-tvs-card={k.slug}
                      data-active={istAktiv ? "true" : "false"}
                      aria-current={istAktiv ? "true" : undefined}
                      aria-label={`${k.titel}: ${k.text}. ${k.beschreibung} Öffnen.`}
                      tabIndex={istAktiv ? 0 : -1}
                      onFocus={() => {
                        if (aktivRef.current !== index) setzeAktiv(index, false);
                      }}
                    >
                      <span className="tvs__text">
                        <span className="tvs__kategorie">{k.kategorie}</span>
                        <span className="tvs__label">{k.titel}</span>
                        <span className="tvs__note">{k.text}</span>
                        <span className="tvs__beschreibung">{k.beschreibung}</span>
                        <span className="tvs__btn">
                          <span className="tvs__play" aria-hidden="true" />
                          Öffnen
                        </span>
                      </span>
                      <span className="tvs__bild">
                        <img
                          className="tvs__img"
                          src={k.bild}
                          width={880}
                          height={1184}
                          alt=""
                          loading="eager"
                          fetchPriority={index === 0 ? "high" : "auto"}
                          decoding="async"
                        />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="tvs__punkte" aria-hidden="true" data-tvs-punkte>
            {karten.map((k, index) => (
              <span
                key={k.slug}
                className={index === aktiv ? "tvs__punkt is-active" : "tvs__punkt"}
                data-tvs-punkt={index === aktiv ? "aktiv" : "ruhig"}
              />
            ))}
          </div>
        </div>
      </div>
    </TvKeyart>
  );
}
