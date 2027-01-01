import { fortschritt } from "@/lib/haushalt/wochenziel";
import { mitWerten } from "@/lib/i18n/sprache";
import "./wochenziel.css";

/**
 * W5 P6: Ruhiger Fortschrittsbalken für das Wochenziel. Messing auf dunklem
 * Track, kein Leuchtschein, keine Animation. Am Handy 16 px, am TV über
 * `gross` 28 px.
 */
export default function WochenzielBalken({
  ziel,
  geschafft,
  name,
  gross = false,
  className,
  vonText,
}: {
  ziel: number;
  geschafft: number;
  /** Optionaler Name vor dem Text (am TV). */
  name?: string;
  gross?: boolean;
  className?: string;
  /** W7 P2: Vorlage für „{a} von {b}“ in der gewählten Sprache. */
  vonText?: string;
}) {
  const wert = fortschritt(geschafft, ziel);
  if (wert.ziel <= 0 && !name) return null;
  const text = vonText ? mitWerten(vonText, { a: wert.geschafft, b: wert.ziel }) : wert.text;
  const klassen = ["wziel", gross ? "wziel--tv" : "", className].filter(Boolean).join(" ");
  return (
    <div
      className={klassen}
      data-wochenziel
      data-wochenziel-prozent={wert.prozent}
      data-wochenziel-gross={gross ? "true" : "false"}
    >
      <div className="wziel__kopf">
        {name ? <span className="wziel__name">{name}</span> : null}
        <span className="wziel__text" data-wochenziel-text>
          {text}
        </span>
      </div>
      <div
        className="wziel__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={Math.max(1, wert.ziel)}
        aria-valuenow={Math.min(wert.geschafft, Math.max(1, wert.ziel))}
        aria-valuetext={`Wochenziel ${text}`}
        aria-label={name ? `Wochenziel ${name}` : "Wochenziel"}
      >
        <span className="wziel__fill" style={{ width: `${wert.prozent}%` }} />
      </div>
    </div>
  );
}
