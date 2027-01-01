"use client";

/**
 * TV-Seite Offen (/tv/offen): ruhige Ansicht für offene und überfällige
 * Aufgaben. Oben groß die Zahlen („7 überfällig“, „28 offen“). Sind Aufgaben
 * überfällig, steht direkt darunter als oberster Block die Ansage der
 * dringendsten Aufgabe: Raum, zuständige Person, Dauer („seit 3 Tagen offen“)
 * und der Handlungssatz („Selina: Müll rausbringen, heute noch erledigen.“).
 * Darunter folgen die weiteren überfälligen Aufgaben, dringendste zuerst,
 * höchstens fünf insgesamt, jede mit Aufgabe, Raum, Person, Dauer und ihrem
 * eigenen Handlungssatz. Ist nichts überfällig, steht oben „Nichts
 * überfällig“ und darunter die nächsten fälligen Aufgaben. Esc/Backspace
 * führen über TvBackMemory zurück. Kein Scrollen, keine Bewegung, keine
 * Tastenhinweise.
 */
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import { datumLangJetzt, uhrzeitJetzt, useTvKeyartBack } from "@/components/tv/TvKeyart";
import { heroBild } from "@/lib/bild/hero";
import { HANDLUNG_ENDE, TV_OFFEN_MAX, type TvOffenView } from "@/lib/haushalt/tvOffen";
import "./tv-offen-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const BG = "/art/keyart/start/haus-detail.jpg";

export default function TvOffenStart({ view }: { view: TvOffenView }) {
  const s = sFuer(useSprache());
  const satzText = (text: string): string => {
    const m = /^Nichts überfällig\. Als Nächstes dran: „(.*)“\.$/.exec(text);
    if (m) return s("Nichts überfällig. Als Nächstes dran: „{x}“.", { x: m[1] });
    if (text === "Nichts überfällig. Alles ist erledigt.") return s(text);
    const h = /^(.*), heute noch erledigen\.$/.exec(text);
    if (h) return `${h[1]}${s(", heute noch erledigen.")}`;
    return text;
  };
  const sprache = useSprache();
  const zurueck = useTvKeyartBack();
  const [uhr, setUhr] = useState("--:--");
  const [datum, setDatum] = useState("");

  useEffect(() => {
    const tick = () => {
      setUhr(uhrzeitJetzt());
      setDatum(datumLangJetzt(sprache));
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, [sprache]);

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
  // Ansage: die dringendste überfällige Aufgabe. Die normale Liste zeigt danach
  // die weiteren überfälligen (dringendste zuerst) – zusammen höchstens fünf.
  const ansage = ueberfaellig ? (view.aufgaben[0] ?? null) : null;
  const weitere = ueberfaellig ? view.aufgaben.slice(1, TV_OFFEN_MAX) : [];
  const liste = ueberfaellig ? weitere : view.naechste;
  const listeZeigen = !ueberfaellig || liste.length > 0;
  const bg = heroBild(BG);

  return (
    <main
      className="tvof"
      data-tvof-root
      data-tvof-zustand={ueberfaellig ? "ueberfaellig" : "ruhig"}
      aria-label={s("Offene Aufgaben am TV")}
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
        <Link href="/tv" className="tvof__brand" data-tvof-home aria-label={s("HausBoard Start")}>
          <span className="tvof__mark" aria-hidden="true" />
          <span className="tvof__word">HAUSBOARD</span>
        </Link>
        <time className="tvof__clock" dateTime={uhr} aria-label={s("Uhrzeit {uhr}", { uhr })}>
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
              <span className="tvof__zahlwort">{" "}{s("überfällig")}</span>
            </p>
          ) : (
            <p className="tvof__zahl tvof__zahl--ruhig" data-tvof-ueberfaellig={0}>
              {s("Nichts überfällig")}
            </p>
          )}
          <p className="tvof__zahl tvof__zahl--offen" data-tvof-offen={view.offen}>
            <span className="tvof__zahlwert">{view.offen}</span>
            <span className="tvof__zahlwort">{" "}{s("offen")}</span>
          </p>
        </div>
        {!ueberfaellig ? (
          <p className="tvof__satz" data-tvof-satz>
            {satzText(view.satz)}
          </p>
        ) : null}
      </section>

      {ansage ? (
        <section className="tvof__ansage" data-tvof-ansage={ansage.id} aria-label={s("Das ist jetzt zu tun")}>
          <p className="tvof__ansage-meta" data-tvof-ansage-meta>
            <span className="tvof__ansage-raum" data-tvof-ansage-raum>
              {s(ansage.raum)}
            </span>
            <span className="tvof__punkt" aria-hidden="true">
              {" · "}
            </span>
            <span className="tvof__ansage-wer" data-tvof-ansage-wer>
              {s(ansage.wer)}
            </span>
            <span className="tvof__punkt" aria-hidden="true">
              {" · "}
            </span>
            <span className="tvof__ansage-dauer" data-tvof-ansage-dauer>
              {s(ansage.zustand)}
            </span>
          </p>
          <p className="tvof__satz tvof__ansage-satz" data-tvof-satz>
            {satzText(view.satz)}
          </p>
        </section>
      ) : null}

      {listeZeigen ? (
        <section
          className="tvof__liste-wrap"
          aria-label={ueberfaellig ? s("Weitere überfällige Aufgaben, älteste zuerst") : s("Nächste fällige Aufgaben")}
        >
          {liste.length === 0 ? (
            <p className="tvof__leer" data-tvof-leer>
              {s("Alles ist erledigt.")}
            </p>
          ) : (
            <ul className="tvof__liste" data-tvof-liste role="list">
              {liste.map((task, index) => (
                <li
                  key={task.id}
                  className={task.handlung ? "tvof__task tvof__task--ueber" : "tvof__task"}
                  data-tvof-task={task.id}
                  data-tvof-rang={ueberfaellig ? index + 2 : index + 1}
                >
                  {task.handlung ? (
                    <span className="tvof__handlung" data-tvof-handlung>
                      {task.wer}:{" "}
                      <span className="tvof__titel" data-tvof-titel>
                        {task.titel}
                      </span>
                      {s(HANDLUNG_ENDE)}
                    </span>
                  ) : (
                    <span className="tvof__titel" data-tvof-titel>
                      {task.titel}
                    </span>
                  )}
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
                      {s(task.zustand)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </main>
  );
}
