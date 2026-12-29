"use client";

/**
 * TV-Seite Offen (/tv/offen): ruhige Ansicht für offene und überfällige
 * Aufgaben. Oben groß die Zahlen („7 überfällig“, „28 offen“), darunter der
 * ruhige Satz, was jetzt zu tun ist, und höchstens fünf Aufgaben, älteste
 * zuerst. Ist nichts überfällig, steht dort „Nichts überfällig“ und die
 * nächsten fälligen Aufgaben. Esc/Backspace führen über TvBackMemory zurück.
 * Kein Scrollen, keine Bewegung, keine Tastenhinweise.
 */
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import { datumLangJetzt, uhrzeitJetzt, useTvKeyartBack } from "@/components/tv/TvKeyart";
import { heroBild } from "@/lib/bild/hero";
import type { TvOffenView } from "@/lib/haushalt/tvOffen";
import "./tv-offen-start.css";

const BG = "/art/keyart/start/haus-detail.jpg";

export default function TvOffenStart({ view }: { view: TvOffenView }) {
  const zurueck = useTvKeyartBack();
  const [uhr, setUhr] = useState("--:--");
  const [datum, setDatum] = useState("");

  useEffect(() => {
    const tick = () => {
      setUhr(uhrzeitJetzt());
      setDatum(datumLangJetzt());
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  // Rückweg auch dann, wenn kein Inhalt den Fokus hält. In der Capture-Phase
  // am Fenster, damit der Rückweg Vorrang vor dem allgemeinen TvKeys-Zurück
  // (feste Bühne) hat und nicht doppelt auslöst.
  useEffect(() => {
    const beiTaste = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Backspace") return;
      event.preventDefault();
      event.stopPropagation();
      zurueck();
    };
    window.addEventListener("keydown", beiTaste, true);
    return () => window.removeEventListener("keydown", beiTaste, true);
  }, [zurueck]);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      zurueck();
    }
  }

  const ueberfaellig = view.ueberfaellig > 0;
  const liste = ueberfaellig ? view.aufgaben : view.naechste;
  const bg = heroBild(BG);

  return (
    <main
      className="tvof"
      data-tvof-root
      data-tvof-zustand={ueberfaellig ? "ueberfaellig" : "ruhig"}
      aria-label="Offene Aufgaben am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvof__backdrop" aria-hidden="true">
        <img
          className="tvof__bgimg"
          src={bg.src}
          srcSet={bg.srcSet}
          sizes="100vw"
          width={bg.width}
          height={bg.height}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        <div className="tvof__scrim" />
      </div>

      <header className="tvof__head">
        <Link href="/tv" className="tvof__brand" data-tvof-home aria-label="HausBoard Start">
          <span className="tvof__mark" aria-hidden="true" />
          <span className="tvof__word">HAUSBOARD</span>
        </Link>
        <time className="tvof__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvof__hero" aria-live="polite">
        <p className="tvof__datum" data-tvof-datum>
          {datum}
        </p>
        <div className="tvof__zahlen" data-tvof-zahlen>
          {ueberfaellig ? (
            <p className="tvof__zahl tvof__zahl--ueber" data-tvof-ueberfaellig={view.ueberfaellig}>
              <span className="tvof__zahlwert">{view.ueberfaellig}</span>
              <span className="tvof__zahlwort">{" "}überfällig</span>
            </p>
          ) : (
            <p className="tvof__zahl tvof__zahl--ruhig" data-tvof-ueberfaellig={0}>
              Nichts überfällig
            </p>
          )}
          <p className="tvof__zahl tvof__zahl--offen" data-tvof-offen={view.offen}>
            <span className="tvof__zahlwert">{view.offen}</span>
            <span className="tvof__zahlwort">{" "}offen</span>
          </p>
        </div>
        <p className="tvof__satz" data-tvof-satz>
          {view.satz}
        </p>
      </section>

      <section
        className="tvof__liste-wrap"
        aria-label={ueberfaellig ? "Überfällige Aufgaben, älteste zuerst" : "Nächste fällige Aufgaben"}
      >
        {liste.length === 0 ? (
          <p className="tvof__leer" data-tvof-leer>
            Alles ist erledigt.
          </p>
        ) : (
          <ul className="tvof__liste" data-tvof-liste role="list">
            {liste.map((task, index) => (
              <li
                key={task.id}
                className="tvof__task"
                data-tvof-task={task.id}
                data-tvof-rang={index + 1}
              >
                <span className="tvof__titel" data-tvof-titel>
                  {task.titel}
                </span>
                <span className="tvof__meta" data-tvof-meta>
                  <span className="tvof__raum">{task.raum}</span>
                  <span className="tvof__punkt" aria-hidden="true">
                    {" · "}
                  </span>
                  <span className="tvof__wer">{task.wer}</span>
                  <span className="tvof__punkt" aria-hidden="true">
                    {" · "}
                  </span>
                  <span className={task.ueberfaelligTage !== null ? "tvof__seit tvof__seit--ueber" : "tvof__seit"}>
                    {task.zustand}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
