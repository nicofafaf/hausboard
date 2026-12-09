"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Markenzeichen „Licht durchs Haus": ein warmer Schein zieht beim Öffnen und
 * bei jedem Seitenwechsel einmal durchs Bild, am TV atmet er dauerhaft.
 * Reines CSS. Abschaltbar über html[data-light="off"] (Einstellungen).
 */
export default function HouseLight() {
  const pathname = usePathname();
  const tv = pathname.startsWith("/tv");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = window.localStorage.getItem("hb-light") === "off";
    document.documentElement.dataset.light = off ? "off" : "on";
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (document.documentElement.dataset.light === "off") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (tv) return; // TV atmet, statt zu ziehen

    element.style.animation = "none";
    void element.offsetWidth; // Neustart erzwingen
    element.style.animation = "";
  }, [pathname, tv]);

  return <div ref={ref} className={`house-light${tv ? " house-light--tv" : ""}`} aria-hidden />;
}
