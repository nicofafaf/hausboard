import type { DeviceRotationWeek } from "@/lib/haushalt/deviceRotation";
import "./deviceRotation.css";

/**
 * Feste Geräte-Rotation: wer diese Woche die Spülmaschine hat, wer die
 * Wäsche macht und wer beide Geräte frei hat. Steht auf /haus und /woche.
 */
export default function DeviceRotation({ rotation }: { rotation: DeviceRotationWeek }) {
  return (
    <section className="devrot" aria-labelledby="devrot-title">
      <header className="devrot__head">
        <h2 className="devrot__title" id="devrot-title">
          Geräte-Rotation
        </h2>
        <span className="devrot__meta">KW {rotation.weekNumber} · 3-Wochen-Takt</span>
      </header>
      <ul className="devrot__list">
        {rotation.entries.map((entry) => (
          <li key={entry.dutyId} className="devrot__item">
            <span className="devrot__duty">{entry.dutyName}</span>
            <span className="devrot__person">{entry.personName}</span>
          </li>
        ))}
        <li className="devrot__item devrot__item--free">
          <span className="devrot__duty">Frei</span>
          <span className="devrot__person">{rotation.free.personName}</span>
        </li>
      </ul>
    </section>
  );
}
