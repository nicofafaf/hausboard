import {
  WOCHENPLAN_MAX_LAENGE,
  WOCHENPLAN_TAGE,
  type Wochenplan as WochenplanWerte,
} from "@/lib/haushalt/wochenplan";
import { speichereWochenplanAction } from "@/lib/haushalt/wochenplanActions";
import "./wochenplan.css";

/**
 * W5 P11: Wochenplan am Handy. Sieben Tageskarten, je eine Hauptaufgabe,
 * waagerecht wischbar mit Rastpunkten. Der Plan läuft im eigenen Streifen,
 * damit die Seite selbst nicht seitlich überläuft.
 */
export default function Wochenplan({ plan }: { plan: WochenplanWerte }) {
  return (
    <section className="wplan" data-wochenplan aria-label="Wochenplan">
      <header className="wplan__head">
        <h2 className="wplan__titel">Wochenplan</h2>
        <span className="wplan__rule" aria-hidden="true" />
      </header>
      <form action={speichereWochenplanAction} className="wplan__form">
        <ol className="wplan__tage">
          {WOCHENPLAN_TAGE.map((tag) => (
            <li key={tag.tag} className="wplan__tag" data-wochenplan-tag={tag.tag}>
              <label className="wplan__label" htmlFor={`wplan-tag-${tag.tag}`}>
                {tag.label}
              </label>
              <input
                id={`wplan-tag-${tag.tag}`}
                name={`tag-${tag.tag}`}
                className="wplan__input"
                type="text"
                maxLength={WOCHENPLAN_MAX_LAENGE}
                defaultValue={plan[String(tag.tag)] ?? ""}
                placeholder="—"
                autoComplete="off"
                enterKeyHint="done"
              />
            </li>
          ))}
        </ol>
        <button type="submit" className="wplan__save" data-wochenplan-save>
          Speichern
        </button>
      </form>
    </section>
  );
}
