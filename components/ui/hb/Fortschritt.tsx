/** Fortschritt: Balken mit Zahl, Farbe nie allein (Wert und Label stehen daneben). */
export function Fortschritt({
  value,
  max = 100,
  label,
  tone = "brass",
  showValue = true,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  tone?: "brass" | "success" | "warning" | "muted";
  showValue?: boolean;
  className?: string;
}) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(safeMax, Math.max(0, value));
  const percent = Math.round((clamped / safeMax) * 100);
  return (
    <div className={["hb-progress", className].filter(Boolean).join(" ")}>
      {label || showValue ? (
        <div className="hb-progress__head">
          {label ? <span>{label}</span> : null}
          {showValue ? <span className="hb-progress__value">{percent} %</span> : null}
        </div>
      ) : null}
      <div
        className="hb-progress__track"
        role="progressbar"
        aria-label={label ?? "Fortschritt"}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
      >
        <span
          className={`hb-progress__fill hb-progress__fill--${tone}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
