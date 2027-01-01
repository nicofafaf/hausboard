import { STAGE_BY_ID, STAGE_ORDER, STAGE_WEIGHTS, type BoxId } from "@/lib/wochenpack/stages";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export default function BoxBars({ boxId }: { boxId: BoxId }) {
  const s = sFuer(useSprache());
  const weights = STAGE_WEIGHTS[boxId];
  return (
    <ul className="essbars" aria-label={s("Fünf Stufen mit Anteil")}>
      {STAGE_ORDER.map((stageId, index) => {
        const stage = STAGE_BY_ID[stageId];
        const value = weights[index];
        return (
          <li className="essbars__row" key={stageId}>
            <span className="essbars__word">{s(stage.word)}</span>
            <span className="essbars__track" aria-hidden>
              <span
                className="essbars__fill"
                style={{ width: `${Math.max(value, 0.8)}%`, background: stage.color }}
              />
            </span>
            <span className="essbars__value">{value.toString().replace(".", ",")} %</span>
          </li>
        );
      })}
    </ul>
  );
}
