import { setzeWochenzielAction } from "@/lib/haushalt/wochenzielActions";
import { serverS } from "@/lib/i18n/seite";
import "./wochenziel.css";

/**
 * W5 P6: Admin setzt das Wochenziel je Person (1–99, leer = kein Ziel).
 * Ruhige Zeile je Person, Eingabe 44 px hoch, Schrift 16 px.
 */
export default async function WochenzielForm({
  personen,
  werte,
}: {
  personen: Array<{ id: string; name: string }>;
  /** Gespeicherte Ziele; fehlt eine Person, gilt das Standardziel (5). */
  werte: Record<string, number>;
}) {
  if (personen.length === 0) return null;
  const { s } = await serverS();
  return (
    <section className="wzielform" data-wochenziel-form aria-label={s("Wochenziel")}>
      <h2 className="wzielform__titel">{s("Wochenziel")}</h2>
      {personen.map((person) => {
        const ziel = werte[person.id] ?? 5;
        return (
          <form key={person.id} action={setzeWochenzielAction} className="wzielform__zeile">
            <input type="hidden" name="personId" value={person.id} />
            <span className="wzielform__name">{person.name}</span>
            <input
              className="wzielform__eingabe"
              type="number"
              name="ziel"
              min={0}
              max={99}
              step={1}
              inputMode="numeric"
              defaultValue={ziel > 0 ? String(ziel) : ""}
              aria-label={s("Wochenziel {x}", { x: person.name })}
              data-wochenziel-eingabe={person.id}
            />
            <button type="submit" className="wzielform__knopf">
              {s("Speichern")}
            </button>
          </form>
        );
      })}
      <p className="wzielform__hinweis">{s("Leer heißt: kein Ziel.")}</p>
    </section>
  );
}
