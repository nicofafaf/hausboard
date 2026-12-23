import type { ButtonHTMLAttributes } from "react";
import { Symbol, type SymbolName } from "./Symbol";

export type SymbolknopfProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  symbol: SymbolName;
  /** Sichtbarer Name fuer Vorlesewerkzeuge; der Knopf zeigt nur das Symbol. */
  label: string;
  variant?: "ghost" | "solid";
  size?: "md" | "lg";
  type?: "button" | "submit" | "reset";
};

/** Symbolknopf: quadratisches Ziel mit eigenem Linien-Symbol und lesbarem Namen. */
export function Symbolknopf({
  symbol,
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...rest
}: SymbolknopfProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={[
        "hb-iconbtn",
        `hb-iconbtn--${variant}`,
        `hb-iconbtn--${size}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      <Symbol name={symbol} size={size === "lg" ? 28 : 22} />
    </button>
  );
}
