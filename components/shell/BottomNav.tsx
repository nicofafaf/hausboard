"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { moreNav, primaryNav, type NavItem } from "@/lib/shell/nav";
import InstallHint from "@/components/ui/InstallHint";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/bereich/spiele") {
    return pathname === "/bereich/spiele" || pathname.startsWith("/spiele");
  }
  if (href === "/essen") {
    return (
      pathname === "/essen" ||
      pathname.startsWith("/essen/") ||
      pathname.startsWith("/packs")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Ein Strichbild je Ziel. Kein Bildpaket, nur Pfade. */
export function NavIcon({ name }: { name: string }) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "/") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
    );
  }
  if (name === "/essen") {
    return (
      <svg {...common}>
        <path d="M4 10h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
        <path d="M3 10h18M8 10V7a4 4 0 0 1 8 0v3M2 13h2M20 13h2" />
      </svg>
    );
  }
  if (name === "/haus") {
    return (
      <svg {...common}>
        <path d="M3 11l9-7 9 7" />
        <path d="M5 10v10h14V10M10 20v-6h4v6" />
      </svg>
    );
  }
  if (name === "/fernbedienung") {
    return (
      <svg {...common}>
        <rect x="2.5" y="4.5" width="19" height="12.5" rx="2.5" />
        <path d="M8 21h8M12 17v4" />
      </svg>
    );
  }
  if (name === "/bereich/spiele") {
    return (
      <svg {...common}>
        <rect x="2.5" y="7" width="19" height="11" rx="4" />
        <path d="M7 10v4M5 12h4M16 11h.01M18.5 14h.01" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

/**
 * Die untere Leiste: vier feste Ziele und „Mehr". „Mehr" schiebt ein Band
 * von rechts ein. Es schließt sich durch Wischen nach rechts, Tippen daneben
 * oder Escape. Kein Fenster, keine Reiterleiste.
 */
export default function BottomNav({
  items,
  activeHref,
}: {
  items: NavItem[];
  activeHref: string;
}) {
  const pathname = usePathname() ?? "/";
  const primary = primaryNav(items);
  const more = moreNav(items);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const firstRef = useRef<HTMLAnchorElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(
      () => firstRef.current?.focus({ preventScroll: true }),
      60,
    );
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  if (primary.length === 0) return null;

  return (
    <>
      <nav className="bottomnav" aria-label="Bereiche">
        {primary.map((item) => {
          const active = isActive(pathname, item.href) || item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "bottomnav__item is-active" : "bottomnav__item"}
              aria-current={active ? "page" : undefined}
            >
              <NavIcon name={item.href} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {more.length > 0 ? (
          <button
            ref={buttonRef}
            type="button"
            className={open ? "bottomnav__item is-active" : "bottomnav__item"}
            aria-expanded={open}
            aria-controls="mehr-band"
            onClick={() => setOpen(true)}
          >
            <NavIcon name="more" />
            <span>Mehr</span>
          </button>
        ) : null}
      </nav>

      {more.length > 0 ? (
        <div
          id="mehr-band"
          className={open ? "moreband is-open" : "moreband"}
          aria-hidden={!open}
        >
          <div
            className="moreband__scrim"
            aria-hidden
            onClick={close}
          />
          <aside
            className="moreband__panel"
            aria-label="Mehr"
            onPointerDown={(event) => {
              drag.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={(event) => {
              const start = drag.current;
              drag.current = null;
              if (!start) return;
              const dx = event.clientX - start.x;
              const dy = event.clientY - start.y;
              if (dx > 60 && Math.abs(dx) > Math.abs(dy)) close();
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
          >
            <div className="moreband__head">
              <p className="moreband__title">Mehr</p>
              <button
                type="button"
                className="moreband__close"
                aria-label="Mehr schließen"
                tabIndex={open ? 0 : -1}
                onClick={close}
              >
                ×
              </button>
            </div>
            <nav className="moreband__list" aria-label="Weitere Bereiche">
              {more.map((item, index) => {
                const active = isActive(pathname, item.href) || item.href === activeHref;
                return (
                  <Link
                    key={item.href}
                    ref={index === 0 ? firstRef : undefined}
                    href={item.href}
                    className={active ? "moreband__item is-active" : "moreband__item"}
                    aria-current={active ? "page" : undefined}
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                  >
                    <span>{item.label}</span>
                    <span className="moreband__arrow" aria-hidden>
                      ›
                    </span>
                  </Link>
                );
              })}
            </nav>
            <InstallHint inline />
            <p className="moreband__hint">Wischen oder daneben tippen schließt.</p>
          </aside>
        </div>
      ) : null}
    </>
  );
}
