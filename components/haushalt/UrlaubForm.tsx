import { PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { endAbsenceAction, setAbsenceAction } from "@/lib/haushalt/actions";
import { URLAUB_GRUND_LABEL, urlaubGrundLabel, urlaubZeitraum } from "@/lib/haushalt/urlaub";
import { serverS } from "@/lib/i18n/seite";
import "./urlaub-form.css";

export interface UrlaubFormPerson {
  id: string;
  name: string;
}

export interface UrlaubFormEintrag {
  id: string;
  personId: string;
  name: string;
  kind: string;
  startsOn: string;
  endsOn: string | null;
}

/**
 * W5 P8: Urlaub/Abwesenheit je Person eintragen (nur Admin). Zeitraum mit
 * Von/Bis; laufende und kommende Einträge lassen sich mit einem Tipp
 * beenden. Die Regeln selbst stehen in lib/haushalt/urlaub.ts.
 */
export default async function UrlaubForm({
  personen,
  eintraege,
  dayKey,
}: {
  personen: UrlaubFormPerson[];
  eintraege: UrlaubFormEintrag[];
  dayKey: string;
}) {
  const { s } = await serverS();
  const offen = eintraege.filter((eintrag) => eintrag.endsOn === null || eintrag.endsOn >= dayKey);
  return (
    <section className="urlaubform" aria-label={s("Urlaub und Abwesenheit")} data-urlaub-form>
      <h2 className="urlaubform__titel">{s("Urlaub")}</h2>
      {offen.length > 0 ? (
        <ul className="urlaubform__liste" data-urlaub-liste>
          {offen.map((eintrag) => (
            <li key={eintrag.id} className="urlaubform__zeile" data-urlaub-eintrag={eintrag.personId}>
              <span className="urlaubform__wer">
                {eintrag.name} · {urlaubGrundLabel(eintrag.kind)} · {urlaubZeitraum(eintrag)}
              </span>
              <form action={endAbsenceAction}>
                <input type="hidden" name="personId" value={eintrag.personId} />
                <SekundaerKnopf type="submit">{s("Wieder da")}</SekundaerKnopf>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={setAbsenceAction} className="urlaubform__form" data-urlaub-neu>
        <label className="urlaubform__feld">
          <span>{s("Person")}</span>
          <select name="personId" className="urlaubform__input" defaultValue={personen[0]?.id ?? ""} required>
            {personen.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className="urlaubform__feld">
          <span>{s("Grund")}</span>
          <select name="kind" className="urlaubform__input" defaultValue="VACATION">
            <option value="VACATION">{URLAUB_GRUND_LABEL.VACATION}</option>
            <option value="SICK">{URLAUB_GRUND_LABEL.SICK}</option>
            <option value="AWAY">{URLAUB_GRUND_LABEL.AWAY}</option>
          </select>
        </label>
        <label className="urlaubform__feld">
          <span>{s("Von")}</span>
          <input type="date" name="from" className="urlaubform__input" defaultValue={dayKey} required />
        </label>
        <label className="urlaubform__feld">
          <span>{s("Bis")}</span>
          <input type="date" name="to" className="urlaubform__input" />
        </label>
        <PrimaerKnopf type="submit">{s("Eintragen")}</PrimaerKnopf>
      </form>
    </section>
  );
}
