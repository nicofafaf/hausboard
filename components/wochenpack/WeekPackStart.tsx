"use client";

import { useFormStatus } from "react-dom";
import { openWeekPackAction } from "@/lib/wochenpack/actions";
import type { BoxId } from "@/lib/wochenpack/stages";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const TIMES = [
  { value: "", label: "egal" },
  { value: "20", label: "20 min" },
  { value: "30", label: "30 min" },
  { value: "45", label: "45 min" },
  { value: "60", label: "60 min" },
];

function Submit({ price }: { price: number }) {
  const s = sFuer(useSprache());
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="kstart__submit" disabled={pending}>
      {pending ? s("Kiste wird gepackt") : price > 0 ? s("Für {n} Taler öffnen", { n: price }) : s("Kiste packen")}
    </button>
  );
}

export default function WeekPackStart({
  boxId,
  label,
  price,
  draws = 7,
  error,
}: {
  boxId: BoxId;
  label: string;
  price: number;
  draws?: number;
  error?: string | null;
}) {
  const s = sFuer(useSprache());
  if (draws <= 0) {
    return (
      <section className="kstart" aria-label={`${label} vorbereiten`}>
        <header className="kstart__head">
          <p className="kstart__eyebrow">Woche vorbereiten</p>
          <h1>{label}</h1>
          <p>Die Woche ist voll.</p>
        </header>
        <a className="kstart__back" href="/essen/kisten">
          ‹ {s("Zurück zu den Kisten")}
        </a>
      </section>
    );
  }

  return (
    <section className="kstart" aria-label={`${label} vorbereiten`}>
      <header className="kstart__head">
        <p className="kstart__eyebrow">Woche vorbereiten</p>
        <h1>{label}</h1>
        <p>
          {draws} {draws === 1 ? "Gericht" : "Gerichte"}.
        </p>
      </header>

      {error ? (
        <p className="kstart__error" role="alert">
          {error}
        </p>
      ) : null}

      <form action={openWeekPackAction} className="kstart__form">
        <input type="hidden" name="boxId" value={boxId} />

        <fieldset className="kstart__field">
          <legend>Zeit heute</legend>
          <div className="kstart__chips">
            {TIMES.map((time, index) => (
              <label key={time.value || "egal"} className="kstart__chip">
                <input
                  type="radio"
                  name="timeBudget"
                  value={time.value}
                  defaultChecked={index === 0}
                />
                <span>{time.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="kstart__field">
          <legend>Was ist noch da?</legend>
          <div className="kstart__leftovers">
            {Array.from({ length: 5 }, (_, index) => (
              <input
                key={index}
                type="text"
                name="leftover"
                maxLength={40}
                placeholder={index === 0 ? "z. B. Kartoffeln" : "Zutat"}
                aria-label={`Rest ${index + 1}`}
                autoComplete="off"
              />
            ))}
          </div>
        </fieldset>

        <Submit price={price} />
      </form>

      <a className="kstart__back" href="/essen/kisten">
        ‹ {s("Zurück zu den Kisten")}
      </a>
    </section>
  );
}
