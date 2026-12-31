"use client";

import { useEffect, useRef, useState } from "react";
import { CONNECT_TOKEN_HEADER } from "@/lib/connect/code";
import { forgetToken, readTabToken } from "@/lib/connect/device";
import "./connect.css";

const POLL_MS = 1500;

interface BindingResponse {
  bound?: boolean;
  ended?: boolean;
  reason?: string | null;
  title?: string;
  href?: string;
  name?: string;
}

/**
 * Leiste für ein verbundenes Handy: zeigt die Bindung und einen Knopf zum
 * Trennen. Endet die Partie, löst sich die Verbindung von selbst – das Handy
 * landet wieder im Verbinden-Bereich. Jedes Handy führt sein eigenes Token
 * mit, damit sich zwei Geräte im selben Profil nicht gegenseitig trennen.
 */
export default function ConnectBoundBar() {
  const [binding, setBinding] = useState<{ title: string; href: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    let alive = true;
    let inflight = false;
    const load = async () => {
      if (inflight || leaving.current) return;
      inflight = true;
      const token = readTabToken();
      try {
        const res = await fetch("/api/connect/binding", {
          cache: "no-store",
          headers: token ? { [CONNECT_TOKEN_HEADER]: token } : undefined,
        });
        if (!alive) return;
        if (!res.ok) return;
        const data = (await res.json()) as BindingResponse;
        if (!alive || leaving.current) return;
        if (data.ended) {
          leaving.current = true;
          // Nur beim eigenen Trennen das Token vergessen. Nach „Lobby schließen“
          // bleibt es, damit das Handy der neuen Partie am selben TV folgen kann.
          if (data.reason === "released") forgetToken(token);
          window.location.assign(
            data.reason === "released" ? "/verbinden?getrennt=1" : "/verbinden?beendet=1",
          );
          return;
        }
        if (data.bound && data.title && data.href) {
          // Der TV hat eine neue Lobby geöffnet: Das Handy folgt ohne Umweg
          // über die Verbinden-Seite.
          if (data.href !== `${window.location.pathname}${window.location.search}`) {
            leaving.current = true;
            window.location.assign(data.href);
            return;
          }
          setBinding({ title: data.title, href: data.href });
        } else {
          setBinding(null);
        }
      } catch {
        // Kein Netz: der nächste Takt versucht es erneut.
      } finally {
        inflight = false;
      }
    };
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  if (!binding) return null;

  const unbind = async () => {
    if (busy) return;
    setBusy(true);
    const token = readTabToken();
    try {
      await fetch("/api/connect/unbind", {
        method: "POST",
        cache: "no-store",
        headers: token ? { [CONNECT_TOKEN_HEADER]: token } : undefined,
      });
    } catch {
      // Auch ohne Netz den Bereich öffnen; die Bindung verfällt mit der Runde.
    }
    forgetToken(token);
    leaving.current = true;
    window.location.assign("/verbinden?getrennt=1");
  };

  return (
    <div className="connectbar" data-connect-bound role="status">
      <p className="connectbar__text">
        Verbunden · <strong>{binding.title}</strong>
      </p>
      <button type="button" className="connectbar__btn" disabled={busy} onClick={() => void unbind()}>
        Trennen
      </button>
    </div>
  );
}
