import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type KnopfProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  href?: string;
  type?: "button" | "submit" | "reset";
  "data-demo-trigger"?: string;
  children: ReactNode;
};

/** Primaerknopf: die eine klare Aktion. */
export function PrimaerKnopf({ href, className, children, type = "button", ...rest }: KnopfProps) {
  const classes = ["hb-btn", "hb-btn--primary", className].filter(Boolean).join(" ");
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
