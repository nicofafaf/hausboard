import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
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
import { testDialogAus } from "@/lib/test/dialoge";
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
  searchParams?: Promise<{ tag?: string | string[] | string[][]; test_dialog?: string | string[] | string[][] }>;
}) {
  await requireHouseholdPage();
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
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
      sprache,
    );
  } catch {
    // Ohne Ziele bleibt der Block ruhig leer.
  }
  const stunde = Number(
    new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", hour12: false }).format(new Date()),
  );
  // W9 P3: Nur für Prüfläufe (HAUSBOARD_TEST_DIALOGE=1) öffnet ?test_dialog=wochenziel den Moment auch ohne Sonntag.
  const testDialog = testDialogAus(params?.test_dialog, ["wochenziel"]);
  const momentFaellig = testDialog === "wochenziel" ? wochenziel.zeilen.length > 0 : tag === todayKey() && sonntagMomentFaellig(tag, stunde);

  const besteSerie = stats.people.reduce((max, person) => Math.max(max, person.streak), 0);
  const ruhigerAbschluss =
    stats.totalDone === 0
      ? tr("rueckblick.abschlussLeer")
      : stats.totalDone === 1
        ? tr("rueckblick.abschluss1")
        : tr("rueckblick.abschlussN", { n: stats.totalDone });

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
          <p className="rueckblick__kicker">{tr("rueckblick.kicker")}</p>
          <h1 className="rueckblick__titel">KW {kw}</h1>
          <p className="rueckblick__zeitraum">
            {stats.from.slice(8, 10)}.{stats.from.slice(5, 7)}. {tr("rueckblick.bis")} {stats.to.slice(8, 10)}.{stats.to.slice(5, 7)}.
            {ansicht.vorwoche ? ` · ${tr("rueckblick.vorwoche")}` : ` · ${tr("rueckblick.stand")}`}
          </p>
        </header>

        <section className="rueckblick__zahlen" aria-label={tr("rueckblick.zahlenAria")} data-rueckblick-zahlen>
          <div className="rueckblick__zahlblock rueckblick__zahlblock--gross">
            <span className="rueckblick__zahl" data-rueckblick-geschafft>
              {stats.totalDone}
            </span>
            <span className="rueckblick__zahllabel">{tr("rueckblick.geschafft")}</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-punkte-gesamt>
              {stats.totalPoints}
            </span>
            <span className="rueckblick__zahllabel">{tr("rueckblick.punkte")}</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-serie-beste>
              {besteSerie}
            </span>
            <span className="rueckblick__zahllabel">{besteSerie === 1 ? tr("rueckblick.serie1") : tr("rueckblick.serieN")}</span>
          </div>
          <div className="rueckblick__zahlblock">
            <span className="rueckblick__zahl" data-rueckblick-taler>
              {stats.totalTaler}
            </span>
            <span className="rueckblick__zahllabel">{tr("rueckblick.taler")}</span>
          </div>
        </section>

        <WochenzielRueckblick zeilen={wochenziel.zeilen} satz={wochenziel.satz} erreicht={wochenziel.erreicht} sprache={sprache} />

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">{tr("rueckblick.werWas")}</h2>
          {stats.people.length === 0 ? (
            <p className="rueckblick__wert">{tr("rueckblick.niemand")}</p>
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
                      {tr("rueckblick.personZeile", { done: person.done, punkte: person.points, serie: person.streak })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="rueckblick__wert rueckblick__top" data-rueckblick-top>
            {stats.topName ? tr("rueckblick.top", { name: stats.topName, n: stats.topDone }) : tr("rueckblick.topNiemand")}
          </p>
        </section>

        <section className="rueckblick__block" data-rueckblick-spiele>
          <h2 className="rueckblick__untertitel">{tr("rueckblick.gespielt")}</h2>
          {spiele.length === 0 ? (
            <p className="rueckblick__spiel-wert" data-rueckblick-spiele-leer>
              {tr("rueckblick.nichtGespielt")}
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
                    {chronikTagKurz(eintrag.playedAt)} · {eintrag.winnerName ?? eintrag.result ?? tr("rueckblick.beendet")}
                    {eintrag.participants.length > 0
                      ? ` · ${eintrag.participants.map((person) => person.name).join(", ")}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/spiele/ehren" className="rueckblick__link">
            {tr("rueckblick.ehren")}
          </Link>
        </section>

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">{tr("rueckblick.naechste")}</h2>
          {stats.nextWeek.length === 0 ? (
            <p className="rueckblick__wert" data-rueckblick-naechste>
              {tr("rueckblick.nichtsOffen")}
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
