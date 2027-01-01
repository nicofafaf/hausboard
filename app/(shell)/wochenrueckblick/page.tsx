import type { Metadata } from "next";
import Link from "next/link";
import FigurSvg from "@/components/figur/FigurSvg";
import WochenzielRueckblick from "@/components/haushalt/WochenzielRueckblick";
import SonntagWochenzielMoment from "@/components/haushalt/SonntagWochenzielMoment";
import {
  ladeWochenzielRueckblick,
  momentSchluessel,
  sonntagMomentFaellig,
} from "@/lib/haushalt/wochenzielRueckblick";
import { requireHouseholdPage } from "@/lib/auth";
import { isDayKey, todayKey } from "@/lib/date";
import { ladeRueckblick } from "@/lib/haushalt/wochenStatistik";
import { figurAusPerson, type FigurWerte } from "@/lib/figur";
import { loadSnapshot } from "@/lib/repo";
import {
  SPIEL_NAMEN,
  chronikTagKurz,
  loadChronikZwischen,
  type ChronikEintrag,
} from "@/lib/spiele/chronik";
import "./wochenrueckblick.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonntagsrückblick · HausBoard" };

/**
 * Sonntagsrückblick am Handy. Alle Werte kommen aus der gespeicherten
 * Wochenstatistik; ohne gespeicherte laufende Woche wird die Vorwoche gezeigt.
 * Welle W4: Figuren der Personen aus der Figuren-Werkstatt, klare Zahlen in
 * einer ruhigen Reihe und ein stiller Abschluss.
 */
export default async function WochenrueckblickPage({
  searchParams,
}: {
  searchParams?: Promise<{ tag?: string | string[] | string[][] }>;
}) {
  await requireHouseholdPage();
  const params = searchParams ? await searchParams : undefined;
  const rawTag = Array.isArray(params?.tag) ? params?.tag[0] : params?.tag;
  const tag = typeof rawTag === "string" && isDayKey(rawTag) ? rawTag : todayKey();
  const ansicht = await ladeRueckblick(tag);
  const stats = ansicht.stats;
  const kw = stats.weekKey.split("-W")[1] ?? stats.weekKey;

  // Spiel-Chronik der Woche: nur Haushaltspersonen, Gäste nie.
  let spiele: ChronikEintrag[] = [];
  try {
    spiele = await loadChronikZwischen(stats.from, stats.to);
  } catch {
    // Ohne Chronik bleibt der Block ruhig leer.
  }

  // Figuren der Personen: dieselben Reglerwerte wie in der Werkstatt (W3).
  const figuren = new Map<string, FigurWerte>();
  try {
    const snapshot = await loadSnapshot(stats.to);
    for (const person of snapshot.people) {
      figuren.set(person.id, figurAusPerson(person));
    }
  } catch {
    // Ohne Snapshot zeigt FigurSvg die ruhige Standardfigur.
  }
  const figurFuer = (personId: string): FigurWerte => figuren.get(personId) ?? figurAusPerson(null);

  // W6 P4: Wochenziele je Person im Rückblick und leiser Sonntagsmoment.
  let wochenziel = { zeilen: [] as Awaited<ReturnType<typeof ladeWochenzielRueckblick>>["zeilen"], satz: "", erreicht: 0 };
  try {
    wochenziel = await ladeWochenzielRueckblick(
      stats.people.map((person) => ({ id: person.personId, name: person.name, done: person.done })),
    );
  } catch {
    // Ohne Ziele bleibt der Block ruhig leer.
  }
  const stunde = Number(
    new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", hour12: false }).format(new Date()),
  );
  const momentFaellig = tag === todayKey() && sonntagMomentFaellig(tag, stunde);

  const besteSerie = stats.people.reduce((max, person) => Math.max(max, person.streak), 0);
  const ruhigerAbschluss =
    stats.totalDone === 0
      ? "Diese Woche blieb ruhig. Nächste Woche zählt wieder jeder Handgriff."
      : stats.totalDone === 1
        ? "Eine Sache geschafft. Das reicht für einen guten Wochenabschluss."
        : `${stats.totalDone} Sachen geschafft. Ein guter Wochenabschluss.`;

  return (
    <main
      className="rueckblick-seite"
      data-rueckblick
      data-rueckblick-woche={stats.weekKey}
      data-rueckblick-von={stats.from}
      data-rueckblick-bis={stats.to}
      data-rueckblick-gespeichert="true"
      data-rueckblick-vorwoche={ansicht.vorwoche ? "true" : "false"}
    >
      <article className="rueckblick">
        <header className="rueckblick__kopf">
          <p className="rueckblick__kicker">Sonntagsrückblick</p>
          <h1 className="rueckblick__titel">KW {kw}</h1>
          <p className="rueckblick__zeitraum">
            {stats.from.slice(8, 10)}.{stats.from.slice(5, 7)}. bis {stats.to.slice(8, 10)}.{stats.to.slice(5, 7)}.
            {ansicht.vorwoche ? " · gespeicherter Stand der Vorwoche" : " · gespeicherter Stand"}
          </p>
        </header>

        <section className="rueckblick__zahlen" aria-label="Zahlen der Woche" data-rueckblick-zahlen>
          <div className="rueckblick__zahlblock rueckblick__zahlblock--gross">
            <span className="rueckblick__zahl" data-rueckblick-geschafft>
              {stats.totalDone}
            </span>
            <span className="rueckblick__zahllabel">geschafft</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-punkte-gesamt>
              {stats.totalPoints}
            </span>
            <span className="rueckblick__zahllabel">Punkte</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-serie-beste>
              {besteSerie}
            </span>
            <span className="rueckblick__zahllabel">{besteSerie === 1 ? "Woche in Folge" : "Wochen in Folge"}</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-taler>
              {stats.totalTaler}
            </span>
            <span className="rueckblick__zahllabel">Taler gesamt</span>
          </div>
        </section>

        <WochenzielRueckblick zeilen={wochenziel.zeilen} satz={wochenziel.satz} erreicht={wochenziel.erreicht} />

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">Wer was geschafft hat</h2>
          {stats.people.length === 0 ? (
            <p className="rueckblick__wert">Niemand eingetragen.</p>
          ) : (
            <ul className="rueckblick__liste" data-rueckblick-personen>
              {stats.people.map((person) => (
                <li
                  key={person.personId}
                  className="rueckblick__zeile rueckblick__zeile--person"
                  data-rueckblick-person={person.personId}
                  data-rueckblick-done={person.done}
                  data-rueckblick-punkte={person.points}
                  data-rueckblick-serie={person.streak}
                >
                  <span className="rueckblick__figur" aria-hidden="true">
                    <FigurSvg figur={figurFuer(person.personId)} pose="stehen" />
                  </span>
                  <span className="rueckblick__person-text">
                    <span className="rueckblick__name">{person.name}</span>
                    <span className="rueckblick__wert">
                      {person.done} geschafft · {person.points} Punkte · Serie {person.streak}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="rueckblick__wert rueckblick__top" data-rueckblick-top>
            {stats.topName ? `Am meisten geschafft: ${stats.topName} (${stats.topDone} Mal)` : "Am meisten geschafft: Niemand"}
          </p>
        </section>

        <section className="rueckblick__block" data-rueckblick-spiele>
          <h2 className="rueckblick__untertitel">Gespielt</h2>
          {spiele.length === 0 ? (
            <p className="rueckblick__spiel-wert" data-rueckblick-spiele-leer>
              Diese Woche wurde nicht gespielt.
            </p>
          ) : (
            <ul
              className="rueckblick__liste"
              data-rueckblick-spiele-liste
              data-rueckblick-spiele-anzahl={spiele.length}
            >
              {spiele.map((eintrag) => (
                <li
                  key={eintrag.ref}
                  className="rueckblick__zeile"
                  data-rueckblick-spiel={eintrag.game}
                  data-rueckblick-spiel-ref={eintrag.ref}
                >
                  <span className="rueckblick__name">{SPIEL_NAMEN[eintrag.game]}</span>
                  <span className="rueckblick__spiel-wert">
                    {chronikTagKurz(eintrag.playedAt)} · {eintrag.winnerName ?? eintrag.result ?? "Beendet"}
                    {eintrag.participants.length > 0
                      ? ` · ${eintrag.participants.map((person) => person.name).join(", ")}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/spiele/ehren" className="rueckblick__link">
            Ruhmesregal und Rekordbuch
          </Link>
        </section>

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">Nächste Woche steht an</h2>
          {stats.nextWeek.length === 0 ? (
            <p className="rueckblick__wert" data-rueckblick-naechste>
              Nichts offen.
            </p>
          ) : (
            <ul className="rueckblick__liste" data-rueckblick-naechste>
              {stats.nextWeek.map((title) => (
                <li key={title} className="rueckblick__zeile">
                  <span className="rueckblick__name">{title}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {momentFaellig ? (
          <SonntagWochenzielMoment
            weekKey={stats.weekKey}
            faellig={momentFaellig}
            zeilen={wochenziel.zeilen}
            satz={wochenziel.satz}
            schluessel={momentSchluessel(stats.weekKey)}
          />
        ) : null}

        <footer className="rueckblick__abschluss" data-rueckblick-abschluss>
          <span className="rueckblick__abschluss-strich" aria-hidden="true" />
          <p className="rueckblick__abschluss-text">{ruhigerAbschluss}</p>
        </footer>
      </article>
    </main>
  );
}
