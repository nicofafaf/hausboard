"use client";

/**
 * TV-Präsentation der Figuren: groß, ruhig, warmes Licht. Alle Figuren der
 * Haushalts stehen mit denselben Werten wie in der Werkstatt auf der Bühne.
 * Pfeiltasten wechseln die Pose; die Schrift bleibt bei mindestens 28 px.
 */
import { useEffect, useState } from "react";
import FigurBuehne from "@/components/figur/FigurBuehne";
import { POSEN, serialisiereFigur, type FigurWerte, type PoseId } from "@/lib/figur";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface TvFigurEintrag {
  id: string;
  name: string;
  figur: FigurWerte;
}

export default function TvFigurBuehne({
  figuren,
  startPose = "stehen",
}: {
  figuren: TvFigurEintrag[];
  startPose?: PoseId;
}) {
  const s = sFuer(useSprache());
  const [pose, setPose] = useState<PoseId>(startPose);

  useEffect(() => {
    function taste(event: KeyboardEvent) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") {
        return;
      }
      event.preventDefault();
      const index = POSEN.findIndex((entry) => entry.id === pose);
      const next = event.key === "ArrowRight" || event.key === "ArrowDown"
        ? (index + 1) % POSEN.length
        : (index - 1 + POSEN.length) % POSEN.length;
      setPose(POSEN[next]!.id);
    }
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [pose]);

  return (
    <section className="tvf" data-tv-figur="" data-tv-figur-pose={pose} aria-label={s("Figuren")}>
      <header className="tvf__kopf">
        <h1 className="tvf__titel">{s("Figuren")}</h1>
        <div className="tvf__posen" role="group" aria-label={s("Pose")}>
          {POSEN.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={pose === entry.id ? "tvf__pose is-selected" : "tvf__pose"}
              aria-pressed={pose === entry.id}
              onClick={() => setPose(entry.id)}
              data-tv-figur-pose-btn={entry.id}
            >
              {s(entry.label)}
            </button>
          ))}
        </div>
      </header>
      <div className="tvf__buehne">
        <FigurBuehne
          className="tvf__reihe"
          label={s("{n} Figuren auf der Bühne", { n: figuren.length })}
          figuren={figuren.map((entry, index) => ({
            id: entry.id,
            figur: entry.figur,
            pose,
            place: index,
          }))}
          drehen
        />
      </div>
      <ul className="tvf__namen" aria-label={s("Namen")}>
        {figuren.map((entry) => (
          <li key={entry.id} className="tvf__name" data-figur-json={serialisiereFigur(entry.figur)}>
            {entry.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
