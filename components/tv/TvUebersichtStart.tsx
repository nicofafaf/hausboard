"use client";

/**
 * TV-Seite Übersicht (/tv/uebersicht): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * und ein ruhiges Feld mit der wichtigsten Zahl. Unten die Karten: in der
 * ersten Reihe die bisherigen Bereiche mit eigenen Bildern (Fernbedienung,
 * FamilieParty, Räume, Ruhebildschirm, Müll), in der zweiten Reihe die weiteren
 * TV-Seiten mit eigenem Linienzeichen (Offen, Sonntag, Erinnerung, Pack, Zug,
 * Budget, Chronik).
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start und setzt dort den Fokus wieder auf „Übersicht öffnen“.
 * Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-uebersicht-start.css";
import { heroBild } from "@/lib/bild/hero";

export type UebersichtSymbol =
  | "offen"
  | "sonntag"
  | "erinnerung"
  | "pack"
  | "zug"
  | "budget"
  | "chronik"
  | "timer"
  | "kochrad"
  | "einkauf"
  | "ziele";

/** W6 P1: eigene, ruhige Reihe für die neuen Alltags-Kacheln. */
export const NEU_SYMBOL = new Set<UebersichtSymbol>(["timer", "kochrad", "einkauf", "ziele"]);

export interface TvKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  /** Eigenes Bild für die erste Reihe. */
  art?: string;
  /** Eigenes Linienzeichen für die zweite Reihe. */
  symbol?: UebersichtSymbol;
}

/** Eigene Messingzeichen der weiteren TV-Seiten; reine Linien. */
function Zeichen({ art }: { art: UebersichtSymbol }) {
  return (
    <svg
      className="tvt__gsymbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "offen" ? (
        <>
          <path d="M9 13h22M9 24h30M9 35h16" />
          <path d="M31 36l4 4 9-11" />
        </>
      ) : null}
      {art === "sonntag" ? (
        <>
          <path d="M8 38h32" />
          <circle cx="24" cy="22" r="8" />
          <path d="M24 6v5M9 13l4 4M39 13l-4 4M4 26h4M40 26h4" />
        </>
      ) : null}
      {art === "erinnerung" ? (
        <>
          <path d="M12 33c3-3 4-6 4-12a8 8 0 0 1 16 0c0 6 1 9 4 12z" />
          <path d="M20 38a4 4 0 0 0 8 0" />
          <path d="M24 8V6" />
        </>
      ) : null}
      {art === "pack" ? (
        <>
          <path d="M11 17h26l-2 23H13z" />
          <path d="M18 17v-4a6 6 0 0 1 12 0v4" />
          <path d="M17 25h14" />
        </>
      ) : null}
      {art === "zug" ? (
        <>
          <path d="M10 18h28l-6-6" />
          <path d="M38 30H10l6 6" />
        </>
      ) : null}
      {art === "budget" ? (
        <>
          <circle cx="24" cy="24" r="16" />
          <path d="M30 17a9 9 0 1 0 0 14" />
          <path d="M15 21h11M15 27h11" />
        </>
      ) : null}
      {art === "chronik" ? (
        <>
          <path d="M24 13c-4-3-9-4-14-4v24c5 0 10 1 14 4 4-3 9-4 14-4V9c-5 0-10 1-14 4z" />
          <path d="M24 13v24" />
          <path d="M15 18h4M15 24h4M29 18h4M29 24h4" />
        </>
      ) : null}
      {art === "timer" ? (
        <>
          <circle cx="24" cy="26" r="14" />
          <path d="M24 18v8l6 4" />
          <path d="M19 8h10M24 8v4" />
        </>
      ) : null}
      {art === "kochrad" ? (
        <>
          <circle cx="24" cy="24" r="16" />
          <path d="M24 8v32M12 14l24 20M36 14L12 34" />
          <circle cx="24" cy="24" r="3" />
        </>
      ) : null}
      {art === "einkauf" ? (
        <>
          <path d="M9 12h5l4 20h19l3-14H16" />
          <path d="M21 39a2 2 0 1 0 0 .1M34 39a2 2 0 1 0 0 .1" />
        </>
      ) : null}
      {art === "ziele" ? (
        <>
          <path d="M10 38V22M22 38V10M34 38V28" />
          <path d="M6 38h30" />
        </>
      ) : null}
    </svg>
  );
}

const BG = "/art/keyart/start/tv-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvUebersichtStart({
  titel,
  status,
  feld,
  karten,
  ruhe = false,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: TvKarte[];
  ruhe?: boolean;
}) {
  const router = useRouter();
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const restRef = useRef<HTMLElement | null>(null);
  const aktivRef = useRef(0);

  useEffect(() => {
    const tick = () => setUhr(uhrzeit());
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Fokus zuerst auf der ersten Karte; im Ruhebildschirm auf den Schirm selbst,
  // damit Esc/Backspace und jede andere Taste dort ankommen.
  useEffect(() => {
    if (ruhe) {
      restRef.current?.focus({ preventScroll: true });
      return;
    }
    refs.current[0]?.focus({ preventScroll: true });
  }, [ruhe]);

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

  function beiRestTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      router.push("/tv");
      return;
    }
    event.preventDefault();
    router.push("/tv/uebersicht");
  }

  if (ruhe) {
    return (
      <main
        ref={restRef}
        className="tvt--rest"
        data-tvt-root
        data-tvt-rest
        tabIndex={-1}
        aria-label="Ruhebildschirm"
        onKeyDown={beiRestTaste}
        onPointerDown={() => router.push("/tv/uebersicht")}
      >
        <p className="tvt__restclock" data-tvt-restclock>
          {uhr}
        </p>
        <svg
          className="tvt__resthouse"
          viewBox="0 0 220 180"
          fill="none"
          stroke="#c9a227"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M24 92 110 26l86 66" />
          <path d="M44 82v74h132V82" />
          <rect x="96" y="112" width="28" height="44" stroke="#9aa3ad" />
          <rect x="62" y="100" width="22" height="22" stroke="#9aa3ad" />
          <rect x="136" y="100" width="22" height="22" stroke="#9aa3ad" />
        </svg>
      </main>
    );
  }

  return (
    <TvKeyart
      page="uebersicht"
      klassisch
      backFocus="uebersicht"
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel="TV am Fernseher"
      stageLabel="TV-Bereiche"
      onKeyDown={beiTaste}
    >
      <ul className="tvt__row" role="list">
        {karten.map((k, index) => ({ k, index })).filter(({ k }) => Boolean(k.art)).map(({ k, index }) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvt__item is-active" : "tvt__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvt__card is-active" : "tvt__card"}
                data-tvt-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvt__frame">
                  <img
                    className="tvt__img"
                    src={heroBild(k.art ?? "").src}
                    srcSet={heroBild(k.art ?? "").srcSet}
                    sizes="(max-width: 899px) 50vw, 480px"
                    width={1392}
                    height={752}
                    alt=""
                    loading="eager"
                    decoding="async"
                  />
                </span>
                <span className="tvt__label">{k.titel}</span>
                <span className="tvt__note">{k.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="tvt__row tvt__row--zeichen" role="list">
        {karten.map((k, index) => ({ k, index })).filter(({ k }) => !k.art && !NEU_SYMBOL.has(k.symbol ?? "sonntag")).map(({ k, index }) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvt__item is-active" : "tvt__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvt__card is-active" : "tvt__card"}
                data-tvt-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvt__frame tvt__frame--zeichen">
                  <Zeichen art={k.symbol ?? "sonntag"} />
                </span>
                <span className="tvt__label">{k.titel}</span>
                <span className="tvt__note">{k.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="tvt__row tvt__row--neu" role="list">
        {karten.map((k, index) => ({ k, index })).filter(({ k }) => !k.art && NEU_SYMBOL.has(k.symbol ?? "sonntag")).map(({ k, index }) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvt__item is-active" : "tvt__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvt__card is-active" : "tvt__card"}
                data-tvt-card={k.slug}
                data-tvt-neu={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvt__frame tvt__frame--zeichen">
                  <Zeichen art={k.symbol ?? "timer"} />
                </span>
                <span className="tvt__text">
                  <span className="tvt__label">{k.titel}</span>
                  <span className="tvt__note">{k.text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
