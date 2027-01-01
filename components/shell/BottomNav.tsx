"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { moreNav, primaryNav, TV_ACTION, type NavItem } from "@/lib/shell/nav";
import { areaForPath } from "@/lib/shell/areas";
import InstallHint from "@/components/ui/InstallHint";
import { Icon, iconForHref, type IconName } from "@/components/ui/hb/Icon";
import { navLabel } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";
import DesktopRail from "./DesktopRail";

function isActive(pathname: string, href: string): boolean {
  const area = areaForPath(pathname);
  if (area) return area.href === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Kompatibler Symbol-Helfer; alle Pfade kommen aus `Icon`. */
export function NavIcon({ name }: { name: string }) {
  return <Icon name={iconForHref(name)} />;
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
  const sprache = useSprache();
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
      <DesktopRail />
      <Link className="bottomnav__tv" href={TV_ACTION.href} aria-label={navLabel(sprache, TV_ACTION.label)}>
        <Icon name={TV_ACTION.icon} size={20} />
        <span>{navLabel(sprache, TV_ACTION.label)}</span>
      </Link>
      <nav className="bottomnav" aria-label={navLabel(sprache, "Bereiche")}>
        {primary.map((item) => {
          const active = isActive(pathname, item.href) || item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "bottomnav__item is-active" : "bottomnav__item"}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={(item.icon ?? iconForHref(item.href)) as IconName} />
              <span>{navLabel(sprache, item.label)}</span>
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
            <Icon name="grid" />
            <span>{navLabel(sprache, "Mehr")}</span>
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
            aria-label={navLabel(sprache, "Mehr")}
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
              <p className="moreband__title">{navLabel(sprache, "Mehr")}</p>
              <button
                type="button"
                className="moreband__close"
                aria-label={navLabel(sprache, "Mehr schließen")}
                tabIndex={open ? 0 : -1}
                onClick={close}
              >
                <Icon name="close" />
              </button>
            </div>
            <nav className="moreband__list" aria-label={navLabel(sprache, "Weitere Bereiche")}>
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
                    <Icon name={item.icon} />
                    <span>{navLabel(sprache, item.label)}</span>
                    <span className="moreband__arrow" aria-hidden>
                      <Icon name="chevron-right" size={20} />
                    </span>
                  </Link>
                );
              })}
            </nav>
            <InstallHint inline />
            <p className="moreband__hint">{navLabel(sprache, "Wischen oder daneben tippen schließt.")}</p>
          </aside>
        </div>
      ) : null}
    </>
  );
}
