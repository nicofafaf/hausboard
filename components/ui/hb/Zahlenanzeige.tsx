import type { ReactNode } from "react";

/** Zahlenanzeige: große Zahl mit Einheit und ruhigem Label, 500-ms-Einzug. */
export function Zahlenanzeige({
  value,
  label,
  unit,
  size = "mobile",
  animateKey,
  className,
}: {
  value: ReactNode;
  label?: string;
  unit?: string;
  size?: "tv" | "section" | "mobile";
  animateKey?: string | number;
  className?: string;
}) {
  return (
    <div className={["hb-number", `hb-number--${size}`, className].filter(Boolean).join(" ")}>
      {label ? <span className="hb-number__label">{label}</span> : null}
      <span className="hb-number__line">
        <span key={animateKey} className="hb-number__value">
          {value}
        </span>
        {unit ? <span className="hb-number__unit">{unit}</span> : null}
      </span>
    </div>
  );
}
