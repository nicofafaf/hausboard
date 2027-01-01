import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvRueckblickStart, { type RueckblickKarte } from "@/components/tv/TvRueckblickStart";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { endOfIsoWeek, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";
import { shortenDishName } from "@/lib/wochenpack/format";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rückblick · TV · HausBoard" };

/**
 * Rückblick am TV: eigenes Keyart, Kopf wie der Start, Status zur Woche und
 * die drei vorhandenen Einträge (Punkte, Offen geblieben, Fazit) als Karten.
 * Daten aus `buildWeekSummary` über den Wochenstand; erreichbar über
 * `/tv/spiele`, Zurück führt über TvBackMemory dorthin oder zum Start.
 */
export default async function TvReviewPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const { s } = await serverS();
  const dayKey = todayKey();
  const weekKey = weekKeyOf(dayKey);
  const kw = weekKey.split("-W")[1] ?? weekKey;
  const snapshot = await loadSnapshot(dayKey);
  const summary = buildWeekSummary({
    dayKey,
    people: snapshot.people,
    tasks: buildTaskViews(snapshot),
    completions: snapshot.completions,
    jokers: await listJokersBetween(startOfIsoWeek(dayKey), endOfIsoWeek(dayKey)),
  });

  // Der Satz nennt die Woche und was darin geschah – oder dass noch nichts da ist.
  const status =
    summary.totalCount === 0 && summary.left.length === 0
      ? s("KW {kw} · Diese Woche noch nichts erledigt.", { kw })
      : s("KW {kw} · {e} erledigt · {p} Punkte · {o} offen.", { kw, e: summary.totalCount, p: summary.totalPoints, o: summary.left.length });
  // Das ruhige Feld zeigt die wichtigste Zahl: die Punkte der Woche.
  const feld = `${summary.totalPoints} ${s(summary.totalPoints === 1 ? "Punkt" : "Punkte")}`;

  const offen =
    summary.left.length === 0
      ? s("Nichts offen geblieben")
      : summary.left.length === 1
        ? `${shortenDishName(summary.left[0].title, 26)} · ${summary.left[0].count}×`
        : s("{n} Aufgaben offen", { n: summary.left.length });
  const fazit = summary.bestDay
    ? `${s(summary.bestDay.label)} · ${summary.activeDays === 1 ? s("{a} aktiver Tag", { a: summary.activeDays }) : s("{a} aktive Tage", { a: summary.activeDays })}`
    : s("{a} aktive Tage · {j} Joker", { a: summary.activeDays, j: summary.jokers });

  const karten: RueckblickKarte[] = [
    {
      slug: "punkte",
      titel: s("Punkte"),
      zustand: s("{p} Punkte · {e} erledigt", { p: summary.totalPoints, e: summary.totalCount }),
      href: "/tv/buehne",
      symbol: "punkte",
    },
    {
      slug: "offen",
      titel: s("Offen geblieben"),
      zustand: offen,
      href: "/tv/buehne",
      symbol: "offen",
    },
    {
      slug: "fazit",
      titel: s("Fazit"),
      zustand: fazit,
      href: "/tv/buehne",
      symbol: "fazit",
    },
  ];

  return (
    <>
      <TvPagePresence stage="chronik" title={s("Rückblick")} hint={status} />
      <TvRueckblickStart titel={s("Rückblick")} status={status} feld={feld} karten={karten} />
    </>
  );
}
