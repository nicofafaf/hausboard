import type { Metadata } from "next";
import Link from "next/link";
import { requireHouseholdPage } from "@/lib/auth";
import { isDayKey, todayKey } from "@/lib/date";
import { ladeRueckblick } from "@/lib/haushalt/wochenStatistik";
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

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">Geschafft diese Woche</h2>
          <p className="rueckblick__zahl" data-rueckblick-geschafft>
            {stats.totalDone}
          </p>
          <ul className="rueckblick__liste">
            {stats.people.map((person) => (
              <li
                key={person.personId}
                className="rueckblick__zeile"
                data-rueckblick-person={person.personId}
                data-rueckblick-done={person.done}
                data-rueckblick-punkte={person.points}
                data-rueckblick-serie={person.streak}
              >
                <span className="rueckblick__name">{person.name}</span>
                <span className="rueckblick__wert">
                  {person.done} geschafft · {person.points} Punkte · Serie {person.streak}
                </span>
              </li>
            ))}
          </ul>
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
          <h2 className="rueckblick__untertitel">Taler gesamt</h2>
          <p className="rueckblick__zahl" data-rueckblick-taler>
            {stats.totalTaler}
          </p>
        </section>

        <section className="rueckblick__block">
          <h2 className="rueckblick__untertitel">Am meisten geschafft</h2>
          <p className="rueckblick__wert" data-rueckblick-top>
            {stats.topName ? `${stats.topName} (${stats.topDone} Mal)` : "Niemand"}
          </p>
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
      </article>
    </main>
  );
}
