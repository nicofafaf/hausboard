import { Icon, Karte, PersonenChip } from "@/components/ui/hb";
import type { DeviceRotationWeek } from "@/lib/haushalt/deviceRotation";
import "./deviceRotation.css";

/**
 * Feste Geräte-Rotation: wer diese Woche die Spülmaschine hat, wer die
 * Wäsche macht und wer beide Geräte frei hat. Steht auf /haus und /woche.
 */
export default function DeviceRotation({ rotation }: { rotation: DeviceRotationWeek }) {
  return (
    <Karte as="section" className="devrot" aria-labelledby="devrot-title">
      <header className="devrot__head">
        <h2 className="devrot__title" id="devrot-title">
          <Icon name="broom" size={20} /> Geräte-Rotation
        </h2>
        <span className="devrot__meta">KW {rotation.weekNumber} · 3-Wochen-Takt</span>
      </header>
      <ul className="devrot__list">
        {rotation.entries.map((entry) => (
          <li key={entry.dutyId} className="devrot__item">
            <span className="devrot__duty">{entry.dutyName}</span>
            <PersonenChip name={entry.personName} />
          </li>
        ))}
        <li className="devrot__item devrot__item--free">
          <span className="devrot__duty">Frei</span>
          <PersonenChip name={rotation.free.personName} role="frei" />
        </li>
      </ul>
    </Karte>
  );
}
