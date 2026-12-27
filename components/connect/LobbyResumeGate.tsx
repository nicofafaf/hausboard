"use client";

import { useEffect } from "react";
import { CONNECT_TOKEN_HEADER } from "@/lib/connect/code";
import { forgetToken, listTokens, rememberBinding } from "@/lib/connect/device";

/**
 * App neu geöffnet (Start „/“): Wer noch an einer laufenden Lobby hängt,
 * landet direkt wieder dort – ohne Code. Ist die Lobby zu, wird das Merkmal
 * still vergessen und die normale Startseite bleibt.
 */
export default function LobbyResumeGate() {
  useEffect(() => {
    const tokens = listTokens();
    if (tokens.length === 0) return;
    let alive = true;
    (async () => {
      for (const token of tokens) {
        if (!alive) return;
        try {
          const res = await fetch("/api/connect/resume", {
            method: "POST",
            headers: { "content-type": "application/json", [CONNECT_TOKEN_HEADER]: token },
            body: JSON.stringify({ token }),
            cache: "no-store",
          });
          if (!res.ok) return;
          const data = (await res.json().catch(() => null)) as {
            state?: string;
            href?: string;
          } | null;
          if (!alive) return;
          if (data?.state === "bound" && data.href) {
            rememberBinding(token);
            window.location.replace(data.href);
            return;
          }
          if (data?.state === "ended") {
            forgetToken(token);
            continue;
          }
          if (data?.state === "unauthenticated") return;
        } catch {
          return;
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return null;
}
