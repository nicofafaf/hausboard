"use client";

/**
 * W6 P2: Update-Hinweis in ruhigem Ton. Registriert den Service Worker und
 * zeigt unten „Neue Fassung bereit." mit „Neu laden" und „Später".
 * Kein automatisches Neuladen, kein Ton, nie auf dem TV.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { UPDATE_LATER, UPDATE_RELOAD, UPDATE_TEXT } from "@/lib/pwa/offline";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import "./update-hinweis.css";

export default function UpdateHinweis() {
  const s = sFuer(useSprache());
  const pathname = usePathname() ?? "/";
  const aufTv = pathname.startsWith("/tv");
  const [bereit, setBereit] = useState(false);
  const [weg, setWeg] = useState(false);
  // W11 P3: sichtbarer Startfokus auf dem ruhigen Knopf „Später" und Tab-Ring
  // innerhalb des Hinweises, solange er sichtbar ist.
  const boxRef = useRef<HTMLElement>(null);
  const spaeterRef = useRef<HTMLButtonElement>(null);
  useFokusFalle(boxRef, bereit && !weg);

  useEffect(() => {
    if (!bereit || weg) return;
    spaeterRef.current?.focus({ preventScroll: true });
  }, [bereit, weg]);

  useEffect(() => {
    if (aufTv || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    let disposed = false;
    let removeState: (() => void) | null = null;

    const watch = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting) setBereit(true);
      const onUpdate = () => {
        const neu = reg.installing;
        if (!neu) return;
        const onChange = () => {
          if (neu.state === "installed" && navigator.serviceWorker.controller) setBereit(true);
        };
        neu.addEventListener("statechange", onChange);
        removeState = () => neu.removeEventListener("statechange", onChange);
      };
      reg.addEventListener("updatefound", onUpdate);
      return () => {
        reg.removeEventListener("updatefound", onUpdate);
        removeState?.();
      };
    };

    let unwatch: (() => void) | null = null;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (disposed) return;
        unwatch = watch(reg);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      unwatch?.();
    };
  }, [aufTv]);

  const neuLaden = useCallback(() => {
    setWeg(true);
    window.location.reload();
  }, []);

  if (aufTv || !bereit || weg) return null;

  return (
    <aside ref={boxRef} className="upd" role="status" aria-live="polite" data-update-hinweis>
      <p className="upd__text">{s(UPDATE_TEXT)}</p>
      <div className="upd__row">
        <button type="button" className="upd__btn upd__btn--haupt" data-update-neu onClick={neuLaden}>
          {s(UPDATE_RELOAD)}
        </button>
        <button ref={spaeterRef} type="button" className="upd__btn" data-update-spaeter onClick={() => setWeg(true)}>
          {s(UPDATE_LATER)}
        </button>
      </div>
    </aside>
  );
}
