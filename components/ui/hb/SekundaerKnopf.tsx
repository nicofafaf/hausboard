import Link from "next/link";
import type { KnopfProps } from "./PrimaerKnopf";

/** Sekundaerknopf: ruhige zweite Aktion, gleiche Form wie der Primärknopf. */
export function SekundaerKnopf({ href, className, children, type = "button", ...rest }: KnopfProps) {
  const classes = ["hb-btn", "hb-btn--secondary", className].filter(Boolean).join(" ");
  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
