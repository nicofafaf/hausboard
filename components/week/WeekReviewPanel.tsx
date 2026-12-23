"use client";

import { Aufgabenzeile, Fortschritt, Icon, Karte, SekundaerKnopf } from "@/components/ui/hb";

import { useState } from "react";
import type { ReviewWeek, WeekReview } from "@/lib/haushalt/weekReview";

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

function since(days: number | null): string {
  if (days === null) return "seit heute";
  if (days <= 0) return "seit heute";
  return `seit ${days} ${plural(days, "Tag", "Tagen")}`;
}

/**
 * „Letzte Woche“ als Block: Punkte je Person, wer am häufigsten dran war und
 * was liegen blieb. Der Knopf öffnet die letzten vier Wochen als Balken.
 */
export default function WeekReviewPanel({
  review,
  weeks,
}: {
  review: WeekReview;
  weeks: ReviewWeek[];
}) {
  const [open, setOpen] = useState(false);
  const max = Math.max(1, ...weeks.flatMap((week) => week.people.map((person) => person.points)));

  return (
    <Karte as="section" className="wreview">
      <div className="review__head">
        <h2 className="panel__title"><Icon name="book" size={20} /> Letzte Woche</h2>
        <span className="review__label">
          {review.from.slice(8, 10)}.{review.from.slice(5, 7)}.–{review.to.slice(8, 10)}.{review.to.slice(5, 7)}.
        </span>
      </div>

      <ul className="wreview__people">
        {review.people.map((person) => (
          <li key={person.personId} className="wreview__person">
            <span className="wreview__name">{person.name}</span>
            <span className="wreview__points">{person.points}</span>
            <span className="wreview__done">{person.done} Mal</span>
          </li>
        ))}
      </ul>

      <p className="wreview__meta">
        {review.topName
          ? `${review.topName} war am häufigsten dran (${review.topDone} Mal).`
          : "Niemand war dran."}{" "}
        {review.openCount > 0
          ? `Liegen geblieben: ${review.openCount} ${plural(review.openCount, "Aufgabe", "Aufgaben")}.`
          : "Nichts liegen geblieben."}
      </p>

      {review.oldest.length > 0 ? (
        <ul className="wreview__oldest">
          {review.oldest.map((item) => (
            <li key={item.taskId}>
              <Aufgabenzeile title={item.title} meta={since(item.daysSince)} status="offen" />
            </li>
          ))}
        </ul>
      ) : null}

      <SekundaerKnopf
        type="button"
        className="wreview__toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name={open ? "chevron-left" : "chevron-right"} size={18} />
        {open ? "Rückblick schließen" : "Rückblick ansehen"}
      </SekundaerKnopf>

      {open ? (
        <div className="wreview__weeks">
          {weeks.map((week, index) => (
            <div key={week.weekKey} className="wreview__week">
              <p className="wreview__weeklabel">
                {week.from.slice(8, 10)}.{week.from.slice(5, 7)}.
                <span>{index === weeks.length - 1 ? "diese Woche" : `${week.totalPoints} Punkte`}</span>
              </p>
              {week.people.map((person) => (
                <div key={person.personId} className="wreview__barrow">
                  <span className="wreview__barname">{person.name}</span>
                  <Fortschritt value={Math.round((person.points / max) * 100)} label={person.name} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </Karte>
  );
}
