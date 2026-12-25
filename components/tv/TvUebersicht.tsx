"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { TvKachel } from "@/lib/tv/uebersicht";
import { TV_KACHEL_LABEL } from "@/lib/tv/uebersicht";
import { isTvMirrorFrame } from "@/lib/tv/mirrorFrame";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, Karte, iconForTvTopic } from "@/components/ui/hb";

export interface UebersichtAufgabe {
  id: string;
  titel: string;
  person: string;
  raum: string;
  ueberfaellig: boolean;
}

export interface UebersichtDaten {
  aufgaben: UebersichtAufgabe[];
  weitere: number;
  essen: { titel: string; hinweis: string } | null;
  haushalt: { name: string; offen: number }[];
  muell: string | null;
  spiele: string[];
  datum: string;
  uhr: string;
}

const POLL_MS = 250;

/**
 * Die Übersicht am TV: links Heute, rechts die Kacheln. Das Handy wählt eine
 * Kachel, dann steht sie groß. Jeder Wechsel blendet in 300 ms, bei
 * reduzierter Bewegung ohne Animation.
 */
export default function TvUebersicht({
  daten,
  initial,
}: {
  daten: UebersichtDaten;
  initial: TvKachel | null;
}) {
  const [kachel, setKachel] = useState<TvKachel | null>(initial);
  const router = useRouter();
  const [uhr, setUhr] = useState(daten.uhr);
  const [datum, setDatum] = useState(daten.datum);

  useEffect(() => {
    const tick = () => {
      const jetzt = new Date();
      setUhr(jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }));
      setDatum(
        jetzt.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "long" }),
      );
    };
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/tv/uebersicht", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { kachel?: TvKachel | null };
        if (alive) setKachel(data.kachel ?? null);
      } catch {
        // Netz weg: nächster Versuch in 250 ms.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  // Das Handy wählt eine andere Bühne: zurück auf die Bühne.
  useEffect(() => {
    if (isTvMirrorFrame()) return;
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { stage?: string; remote?: { mode?: string } };
        // Bei der Kartenfernbedienung führt die Brücke die Navigation aus.
        if (data.remote?.mode === "start") return;
        if (alive && data.stage && data.stage !== "uebersicht") router.push("/tv/buehne");
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    const id = window.setInterval(() => void tick(), 400);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [router]);

  const kachelInhalt = (art: TvKachel) => {
    if (art === "essen") {
      return daten.essen ? (
        <>
          <p className="tvu__gross">{daten.essen.titel}</p>
          <p className="tvu__klein">{daten.essen.hinweis}</p>
        </>
      ) : (
        <p className="tvu__gross">{TV_EMPTY.uebersichtEssen}</p>
      );
    }
    if (art === "haushalt") {
      return (
        <>
          <p className="tvu__kicker">Offen je Person</p>
          <ul className="tvu__liste">
            {daten.haushalt.map((row) => (
              <li key={row.name}>
                <span>{row.name}</span>
                <strong>{row.offen}</strong>
              </li>
            ))}
          </ul>
        </>
      );
    }
    if (art === "muell") return <p className="tvu__gross">{daten.muell ?? TV_EMPTY.uebersichtMuell}</p>;
    if (art === "spiele") {
      return (
        <>
          <p className="tvu__kicker">Zuletzt gespielt</p>
          {daten.spiele.length > 0 ? (
            <ul className="tvu__liste">
              {daten.spiele.map((spiel) => (
                <li key={spiel}>
                  <span>{spiel}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tvu__klein">Noch keine Partie gespielt. Starte eine am Handy.</p>
          )}
        </>
      );
    }
    return (
      <>
        <p className="tvu__uhr">{uhr}</p>
        <p className="tvu__klein">{datum}</p>
      </>
    );
  };

  if (kachel) {
    return (
      <main className="tvu tvu--gross tvframe tv-uebersicht" data-kachel={kachel}>
        <TvFace topic="uebersicht" />
        <header className="tvframe__head tvu__head">
          <p className="tvu__kicker"><Icon name={iconForTvTopic(kachel)} size={30} variant="filled" /> {TV_KACHEL_LABEL[kachel]}</p>
          <TvClock />
        </header>
        <div className="tvu__grossinhalt" key={kachel}>
          {kachelInhalt(kachel)}
        </div>
      </main>
    );
  }

  return (
    <main className="tvu tvframe" data-kachel="uebersicht">
      <TvFace topic="uebersicht" />
      <header className="tvframe__head tvu__head">
        <p className="tvu__kicker"><Icon name="compass" size={30} variant="filled" /> HausBoard · Übersicht</p>
        <TvClock />
      </header>
      <section className="tvu__heute" aria-label="Heute">
        <p className="tvu__kicker"><Icon name="sun" size={26} /> Heute</p>
        <h1 className="tvu__titel">Offene Aufgaben</h1>
        <ul className="tvu__aufgaben">
          {daten.aufgaben.slice(0, 3).map((aufgabe) => (
            <li key={aufgabe.id} className={aufgabe.ueberfaellig ? "is-spaet" : ""}>
              <span className="tvu__aufgabe">{aufgabe.titel}</span>
              <span className="tvu__wer">
                {aufgabe.person} · {aufgabe.raum}
              </span>
            </li>
          ))}
        </ul>
        {daten.aufgaben.length === 0 ? <p className="tvu__klein">{TV_EMPTY.uebersichtAufgaben}</p> : null}
        {daten.weitere + Math.max(0, daten.aufgaben.length - 3) > 0 ? (
          <p className="tvu__mehr">
            +{daten.weitere + Math.max(0, daten.aufgaben.length - 3)} weitere
          </p>
        ) : null}
      </section>

      <section className="tvu__kacheln" aria-label="Überblick">
        <Karte as="div" className="tvu__kachel tv-card">
          <p className="tvu__kicker"><Icon name="plate" size={24} /> Essen</p>
          <p className="tvu__wert">{daten.essen?.titel ?? "Noch kein Gericht"}</p>
          <p className="tvu__klein">{daten.essen?.hinweis ?? "Am Handy eintragen."}</p>
        </Karte>
        <Karte as="div" className="tvu__kachel tv-card">
          <p className="tvu__kicker"><Icon name="broom" size={24} /> Haushalt</p>
          {daten.haushalt.length > 0 ? (
            <ul className="tvu__mini">
              {daten.haushalt.map((row) => (
                <li key={row.name}>
                  <span>{row.name}</span>
                  <strong>{row.offen}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tvu__klein">Noch keine Personen eingetragen. Lege sie am Handy an.</p>
          )}
        </Karte>
        <Karte as="div" className="tvu__kachel tv-card">
          <p className="tvu__kicker"><Icon name="trash" size={24} /> Müll</p>
          <p className="tvu__wert">{daten.muell ?? "Nichts geplant."}</p>
        </Karte>
        <Karte as="div" className="tvu__kachel tv-card">
          <p className="tvu__kicker"><Icon name="gamepad" size={24} /> Spiele</p>
          {daten.spiele.length > 0 ? (
            <ul className="tvu__mini">
              {daten.spiele.map((spiel) => (
                <li key={spiel}>
                  <span>{spiel}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tvu__klein">{TV_EMPTY.uebersichtSpiele}</p>
          )}
        </Karte>
        <Karte as="div" className="tvu__kachel tvu__kachel--uhr tv-card">
          <p className="tvu__kicker"><Icon name="clock" size={24} /> Jetzt</p>
          <p className="tvu__uhr">{uhr}</p>
          <p className="tvu__klein">{datum}</p>
        </Karte>
      </section>
    </main>
  );
}
