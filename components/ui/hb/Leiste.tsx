"use client";

import Link from "next/link";
import { Symbol, type SymbolName } from "./Symbol";

export type LeisteItem = {
  id: string;
  label: string;
  href?: string;
  symbol?: SymbolName;
};

/** Leiste: ruhige Segment-Leiste für Reiter, Filter oder Bereichswechsel. */
export function Leiste({
  items,
  value,
  onSelect,
  ariaLabel,
  className,
}: {
  items: LeisteItem[];
  value?: string;
  onSelect?: (id: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const allLinks = items.length > 0 && items.every((item) => Boolean(item.href));
  const content = items.map((item) => {
    const active = item.id === value;
    const classes = ["hb-bar__item", active ? "is-active" : ""].filter(Boolean).join(" ");
    const inner = (
      <>
        {item.symbol ? <Symbol name={item.symbol} size={18} /> : null}
        <span>{item.label}</span>
      </>
    );
    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          className={classes}
          aria-current={active ? "page" : undefined}
        >
          {inner}
        </Link>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        className={classes}
        aria-pressed={active}
        onClick={() => onSelect?.(item.id)}
      >
        {inner}
      </button>
    );
  });

  if (allLinks) {
    return (
      <nav className={["hb-bar", className].filter(Boolean).join(" ")} aria-label={ariaLabel}>
        {content}
      </nav>
    );
  }

  return (
    <div
      className={["hb-bar", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={ariaLabel}
    >
      {content}
    </div>
  );
}
