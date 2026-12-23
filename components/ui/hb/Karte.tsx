import type { HTMLAttributes } from "react";

/** Karte: eine ruhige Fläche für Inhalt, überall gleich. */
export function Karte({
  as: Tag = "section",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: "section" | "article" | "div" | "aside" }) {
  return (
    <Tag className={["hb-card", className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </Tag>
  );
}
