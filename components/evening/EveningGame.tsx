"use client";

import Link from "next/link";
import { useState } from "react";
import { shufflePrompts, type EveningPrompt } from "@/lib/evening/deck";

type ModeId = "finger" | "wasser" | "erzaehlen";

const MODES: { id: ModeId; label: string; hint: string }[] = [
  { id: "finger", label: "Finger", hint: "Wer es erlebt hat, senkt einen Finger." },
  { id: "wasser", label: "Wasser", hint: "Wer es erlebt hat, nimmt einen Schluck Wasser." },
  { id: "erzaehlen", label: "Erzählen", hint: "Wer möchte, erzählt kurz. Niemand muss." },
];

interface Cover {
  src: string;
  srcSet: string;
  alt: string;
}

export default function EveningGame({ cover }: { cover: Cover }) {
  const [entered, setEntered] = useState(false);
  const [finished, setFinished] = useState(false);
  const [deck, setDeck] = useState<EveningPrompt[]>([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<ModeId>("wasser");

  const start = () => {
    setDeck(shufflePrompts());
    setIndex(0);
    setFinished(false);
    setEntered(true);
  };

  const next = () => {
    if (index + 1 >= deck.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
  };

  if (!entered) {
    return (
      <section className="evening__gate">
        <img
          className="evening__cover"
          src={cover.src}
          srcSet={cover.srcSet}
          sizes="(max-width: 800px) 100vw, 560px"
          alt={cover.alt}
          width={1280}
          height={720}
        />
        <div className="evening__gateside">
          <p className="eyebrow">Abendspiele · 18+</p>
          <h1 className="hero__title">Ich hab noch nie</h1>
          <p className="hero__meta">
            Ein Kartendeck für einen geselligen Abend. Ihr entscheidet vor jeder Karte, ob ein
            Finger, ein Schluck Wasser oder eine kurze Erzählung passt.
          </p>
          <ul className="evening__rules">
            <li>Freiwillig. Wasser zählt genauso wie alles andere.</li>
            <li>„Aussetzen“ ist immer okay – ohne Begründung.</li>
            <li>Keine Punkte, keine Namen, kein Verlauf.</li>
            <li>Nur für freigegebene Erwachsene. Gäste haben keinen Zugang.</li>
          </ul>
          <div className="evening__actions">
            <button type="button" className="btn" onClick={start}>
              Ich bin 18+ und spiele freiwillig
            </button>
            <Link className="btn btn--quiet" href="/bereich/spiele">
              Zurück
            </Link>
          </div>
          <p className="evening__safety">
            Kein Zwang, keine Mengen. Wenn jemand nicht möchte, ist die Karte für diese Person
            vorbei.
          </p>
        </div>
      </section>
    );
  }

  if (finished) {
    return (
      <section className="panel evening__done">
        <p className="eyebrow">Abend · Durchgespielt</p>
        <h2 className="panel__title">Das war die Runde.</h2>
        <p className="panel__meta">
          Kein Punktestand, kein Verlauf – nur ein Abend. Ihr könnt neu mischen oder aufhören.
        </p>
        <div className="evening__actions">
          <button type="button" className="btn" onClick={start}>
            Noch einmal mischen
          </button>
          <Link className="btn btn--quiet" href="/bereich/spiele">
            Zurück zu den Spielen
          </Link>
        </div>
      </section>
    );
  }

  const prompt = deck[index];
  if (!prompt) {
    return (
      <section className="panel evening__done">
        <p className="panel__meta">Das Deck ist leer. Bitte neu mischen.</p>
        <button type="button" className="btn" onClick={start}>
          Neu mischen
        </button>
      </section>
    );
  }

  const currentMode = MODES.find((item) => item.id === mode) ?? MODES[0];
  const progress = Math.round(((index + 1) / deck.length) * 100);

  return (
    <div className="evening">
      <div className="evening__bar">
        <p className="eyebrow">
          Abend · Karte {index + 1} von {deck.length}
        </p>
        <Link className="evening__end" href="/bereich/spiele">
          Beenden
        </Link>
      </div>

      <div
        className="evening__progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={deck.length}
        aria-valuenow={index + 1}
        aria-label="Fortschritt im Kartendeck"
      >
        <span style={{ width: `${progress}%` }} />
      </div>

      <section className="evening__card" aria-live="polite">
        <p className="evening__tag">{prompt.tag}</p>
        <p className="evening__prompt">Ich hab noch nie {prompt.text}</p>
      </section>

      <div className="evening__modes" role="group" aria-label="Was passiert bei Übereinstimmung?">
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              item.id === mode ? "evening__mode evening__mode--active" : "evening__mode"
            }
            aria-pressed={item.id === mode}
            onClick={() => setMode(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="evening__hint">{currentMode.hint}</p>

      <div className="evening__actions">
        <button type="button" className="btn" onClick={next}>
          {index + 1 >= deck.length ? "Runde beenden" : "Nächste Karte"}
        </button>
        <button type="button" className="btn btn--quiet" onClick={next}>
          Aussetzen
        </button>
        <button type="button" className="btn btn--quiet" onClick={start}>
          Neu mischen
        </button>
      </div>

      <p className="evening__safety">
        Wasser zählt genauso. Aussetzen ist immer okay. Kein Zwang.
      </p>
    </div>
  );
}
