import { Icon, Karte, Zahlenanzeige } from "@/components/ui/hb";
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
    <Karte as="section" className="scores" aria-label="Punkte-Stand">
      <header className="scores__head">
        <h2 className="scores__title">
          <Icon name="trophy" size={20} /> Punkte
        </h2>
        <div className="scores__meta">
          KW {scores.weekKey.split("-W")[1]} ·{" "}
          <Zahlenanzeige label="Diese Woche" value={scores.weekTotal} unit="Punkte" size="mobile" />
          {" · "}
          <Zahlenanzeige label="Gesamt" value={scores.totalPoints} unit="Punkte" size="mobile" />
        </div>
      </header>
      <div className="scores__grid">
        {scores.rows.map((row) => (
          <div
            key={row.personId}
            className={row.personId === viewerId ? "score score--viewer" : "score"}
          >
            <span className="score__name">
              <Icon name="user" size={14} variant="small" /> {row.name}
            </span>
            <span className="score__line">
              <Zahlenanzeige value={row.week} unit="Wochenpunkte" size="mobile" />
              <span className="score__total"> · {row.total} gesamt</span>
            </span>
          </div>
        ))}
      </div>
    </Karte>
  );
}
