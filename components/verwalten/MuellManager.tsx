import { PrimaerKnopf } from "@/components/ui/hb";
import {
  addMuellTerminAction,
  deleteMuellRhythmusAction,
  deleteMuellTerminAction,
  saveMuellRhythmusAction,
} from "@/lib/muell/actions";
import {
  MUELL_ARTEN,
  MUELL_RHYTHMEN,
  muellRhythmusLabel,
  shortDate,
  weekdayLong,
  type MuellKarteView,
  type MuellRhythmusAngabe,
} from "@/lib/muell/karte";
import type { MuellTerminRow } from "@/lib/muell/store";
import type { DayKey } from "@/lib/date";
import "./muell-manager.css";

/**
 * Admin pflegt die Abfuhrtermine: anlegen, löschen, Art und Datum wählen,
 * optional einen Rhythmus je Art mit Stichtag. Keine externe Quelle.
 */
export default function MuellManager({
  view,
  appointments,
  cycles,
  today,
  notice,
  error,
}: {
  view: MuellKarteView;
  appointments: MuellTerminRow[];
  cycles: MuellRhythmusAngabe[];
  today: DayKey;
  notice?: string | null;
  error?: string | null;
}) {
  const cycleByKind = new Map(cycles.map((cycle) => [cycle.kind, cycle]));

  return (
    <div className="vmm">
      {notice ? (
        <p className="vmm__notice" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="vmm__error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="vmm__block" aria-labelledby="vmm-add-title">
        <h3 className="vmm__title" id="vmm-add-title">
          Termin anlegen
        </h3>
        <form action={addMuellTerminAction} className="vmm__form">
          <label className="vmm__field">
            <span>Art</span>
            <select className="vmm__input" name="kind" defaultValue="rest" required>
              {MUELL_ARTEN.map((art) => (
                <option key={art.kind} value={art.kind}>
                  {art.label}
                </option>
              ))}
            </select>
          </label>
          <label className="vmm__field">
            <span>Datum</span>
            <input className="vmm__input" type="date" name="date" defaultValue={today} required />
          </label>
          <PrimaerKnopf  type="submit">
            Termin anlegen
          </PrimaerKnopf>
        </form>
      </section>

      <section className="vmm__block" aria-labelledby="vmm-list-title">
        <div className="vmm__head">
          <h3 className="vmm__title" id="vmm-list-title">
            Gepflegte Termine
          </h3>
          <span className="vmm__count">
            {appointments.length === 0
              ? "noch keine"
              : appointments.length === 1
                ? "1 Termin"
                : `${appointments.length} Termine`}
          </span>
        </div>
        {appointments.length === 0 ? (
          <p className="vmm__empty">
            Noch keine Termine gepflegt. Die Müllkarte zeigt so lange ehrlich „Keine Termine
            gepflegt“.
          </p>
        ) : (
          <ul className="vmm__list">
            {appointments.map((termin) => (
              <li key={termin.id} className="vmm__row">
                <span className="vmm__date">
                  {weekdayLong(termin.date)} {shortDate(termin.date)}
                </span>
                <span className={`waste-badge vmm__badge waste-tone--${termin.kind}`}>
                  {MUELL_ARTEN.find((art) => art.kind === termin.kind)?.label ?? termin.kind}
                </span>
                <form action={deleteMuellTerminAction}>
                  <input type="hidden" name="id" value={termin.id} />
                  <button className="vmm__delete" type="submit">
                    Löschen
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vmm__block" aria-labelledby="vmm-rhythm-title">
        <h3 className="vmm__title" id="vmm-rhythm-title">
          Rhythmus je Art
        </h3>
        <p className="vmm__note">
          Optional: Aus Stichtag und Takt rechnet die Müllkarte die nächsten Termine vor.
        </p>
        <div className="vmm__cycles">
          {MUELL_ARTEN.map((art) => {
            const cycle = cycleByKind.get(art.kind);
            return (
              <div key={art.kind} className="vmm__cycle">
                <span className={`waste-badge vmm__badge waste-tone--${art.tone}`}>
                  {art.label}
                </span>
                <form action={saveMuellRhythmusAction} className="vmm__cycleform">
                  <input type="hidden" name="kind" value={art.kind} />
                  <label className="vmm__field">
                    <span>Takt</span>
                    <select
                      className="vmm__input"
                      name="rhythm"
                      defaultValue={cycle?.rhythm ?? "every_2_weeks"}
                    >
                      {MUELL_RHYTHMEN.map((rhythm) => (
                        <option key={rhythm.value} value={rhythm.value}>
                          {rhythm.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="vmm__field">
                    <span>Stichtag</span>
                    <input
                      className="vmm__input"
                      type="date"
                      name="startOn"
                      defaultValue={cycle?.startOn ?? today}
                      required
                    />
                  </label>
                  <button className="vmm__save" type="submit">
                    Speichern
                  </button>
                </form>
                {cycle ? (
                  <form action={deleteMuellRhythmusAction} className="vmm__cycleremove">
                    <span className="vmm__cyclecurrent">
                      Gilt: {muellRhythmusLabel(cycle.rhythm)} ab {shortDate(cycle.startOn)}
                    </span>
                    <input type="hidden" name="kind" value={art.kind} />
                    <button className="vmm__delete" type="submit">
                      Rhythmus entfernen
                    </button>
                  </form>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <p className="vmm__foot">
        {view.next
          ? `Nächster Termin: ${view.next.weekday}, ${view.next.dateShort} · ${view.next.kinds
              .map((kind) => kind.label)
              .join(" + ")}`
          : view.configured
            ? "Kein kommender Termin."
            : "Keine Termine gepflegt."}
      </p>
    </div>
  );
}
