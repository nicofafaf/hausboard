import type { ScoreBoard } from "@/lib/haushalt/scores";

/** Punkte-Stand oben in "Heute": Wochenpunkte je Person plus laufendes Gesamt. */
export default function ScoreStrip({
  scores,
  viewerId,
}: {
  scores: ScoreBoard;
  viewerId: string;
}) {
  return (
    <section className="scores" aria-label="Punkte-Stand">
      <header className="scores__head">
        <h2 className="scores__title">Punkte</h2>
        <p className="scores__meta">
          KW {scores.weekKey.split("-W")[1]} · {scores.weekTotal} Punkte diese Woche ·{" "}
          {scores.totalPoints} Punkte gesamt
        </p>
      </header>
      <div className="scores__grid">
        {scores.rows.map((row) => (
          <div
            key={row.personId}
            className={row.personId === viewerId ? "score score--viewer" : "score"}
          >
            <span className="score__name">{row.name}</span>
            <span className="score__line">
              <span className="score__week">{row.week}</span>
              <span className="score__unit"> Punkte</span>
              <span className="score__total"> · {row.total} gesamt</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
