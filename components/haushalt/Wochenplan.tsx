import { cookies } from "next/headers";
import {
  WOCHENPLAN_MAX_LAENGE,
  WOCHENPLAN_TAGE,
  type Wochenplan as WochenplanWerte,
} from "@/lib/haushalt/wochenplan";
import { speichereWochenplanAction } from "@/lib/haushalt/wochenplanActions";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import { wochentagName } from "@/lib/i18n/ui";
import "./wochenplan.css";

/**
 * W5 P11: Wochenplan am Handy. Sieben Tageskarten, je eine Hauptaufgabe,
 * waagerecht wischbar mit Rastpunkten. Der Plan läuft im eigenen Streifen,
 * damit die Seite selbst nicht seitlich überläuft. W8 P1: DE/EN.
 */
export default async function Wochenplan({ plan }: { plan: WochenplanWerte }) {
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  return (
    <section className="wplan" data-wochenplan aria-label={t(sprache, "woche.wochenplan")}>
      <header className="wplan__head">
        <h2 className="wplan__titel">{t(sprache, "woche.wochenplan")}</h2>
        <span className="wplan__rule" aria-hidden="true" />
      </header>
      <form action={speichereWochenplanAction} className="wplan__form">
        <ol className="wplan__tage">
          {WOCHENPLAN_TAGE.map((tag) => (
            <li key={tag.tag} className="wplan__tag" data-wochenplan-tag={tag.tag}>
              <label className="wplan__label" htmlFor={`wplan-tag-${tag.tag}`}>
                {wochentagName(sprache, tag.label)}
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
          {t(sprache, "woche.speichern")}
        </button>
      </form>
    </section>
  );
}
