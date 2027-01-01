"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import {
  TV_AUTO_OPEN_KEY,
  TV_AUTO_OPEN_SESSION_KEY,
  readAutoOpen,
  shouldAutoOpen,
  type TvNextAction,
  type TvPresence,
} from "@/lib/tv/presence";

const POLL_MS = 2500;

interface PresenceResponse {
  presence: TvPresence;
  next: TvNextAction | null;
}

/**
 * „TV läuft“ am Handy: ruhiger Streifen oben, ein Tipp öffnet die
 * Fernbedienung. Kein Popup, blockiert nichts. Mit dem Schalter in der
 * Fernbedienung öffnet sie sich beim Öffnen der App von selbst.
 */
export default function TvLiveBanner({ autoOpen = false }: { autoOpen?: boolean }) {
  const s = sFuer(useSprache());
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const [data, setData] = useState<PresenceResponse | null>(null);
  const autoTried = useRef(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/presence", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as PresenceResponse;
        if (alive) setData(json);
      } catch {
        // Kein Netz: der nächste Versuch kommt von selbst.
      }
    };
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  // Einmal pro Sitzung automatisch öffnen, wenn der Wunsch an ist.
  useEffect(() => {
    if (!autoOpen || !data?.presence.active || autoTried.current) return;
    let enabled = false;
    let alreadyOpened = false;
    try {
      enabled = readAutoOpen(window.localStorage.getItem(TV_AUTO_OPEN_KEY));
      alreadyOpened = window.sessionStorage.getItem(TV_AUTO_OPEN_SESSION_KEY) === "1";
    } catch {
      enabled = false;
    }
    if (!shouldAutoOpen({ active: data.presence.active, enabled, pathname, alreadyOpened })) {
      return;
    }
    autoTried.current = true;
    try {
      window.sessionStorage.setItem(TV_AUTO_OPEN_SESSION_KEY, "1");
    } catch {
      // Kein Speicher: trotzdem einmal öffnen.
    }
    router.push("/fernbedienung");
  }, [autoOpen, data, pathname, router]);

  const presence = data?.presence;
  const next = data?.next;
  if (!presence?.active || !next) return null;

  return (
    <section className="tvlive" aria-label={s("TV läuft")}>
      <div className="tvlive__text">
        <p className="tvlive__kicker">
          <span className="tvlive__dot" aria-hidden />
          {s("TV läuft")}
        </p>
        <p className="tvlive__title">{presence.title ? s(presence.title) : s("Am TV")}</p>
        {presence.screenOn && presence.title ? (
          <p className="tvlive__hint">{s(next.hint)}</p>
        ) : null}
      </div>
      <Link className="tvlive__cta" href={next.href}>
        {s(next.label)}
      </Link>
    </section>
  );
}
