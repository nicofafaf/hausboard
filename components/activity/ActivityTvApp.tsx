"use client";

/**
 * Activity am TV: Hauptmenü, offene Lobby und laufende Partie in einem Ablauf.
 * Der Fernseher bleibt am selben Ort (/tv/activity); der Stand kommt vom
 * Server (/api/lobby/state, /api/lobby/control). Den Begriff bekommt der TV
 * nie – die Bühne (ActivityTv) zeigt nur Kategorie, Zeit und Punkte.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import type { LobbyView } from "@/lib/lobby/kinds";
import ActivityLobby from "./ActivityLobby";
import ActivityMainMenu from "./ActivityMainMenu";
import ActivityTv from "./ActivityTv";
import { useActivityRoom } from "./useActivityRoom";
import "./activity-menu.css";

const POLL_MS = 800;

interface StateResponse {
  lobby?: LobbyView | null;
  version?: string;
}

function asActivityLobby(value: LobbyView | null | undefined): LobbyView | null {
  return value && value.kind === "activity" ? value : null;
}

function ActivityStage({
  lobby,
  control,
  busy,
  error,
  onJuryOverride,
  onBuzzerWertung,
}: {
  lobby: LobbyView;
  control: (action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  error: string | null;
  onJuryOverride: (outcome: "ok" | "verstoss") => void;
  onBuzzerWertung: (outcome: "richtig" | "falsch") => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useTvFocus(rootRef);
  const phase = lobby.activity?.phase ?? "lobby";
  const testmodus = lobby.activity?.testmodus === true;
  const testJury = Boolean(lobby.activity?.jury);
  const [origin, setOrigin] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const bekannteSpieler = useRef<Set<string> | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Kurzer, nicht blockierender Hinweis, wenn jemand mitten in der Partie
  // dazukommt. Die laufende Runde und ihre Bedienelemente bleiben frei.
  useEffect(() => {
    const players = lobby.activity?.players ?? [];
    const ids = new Set(players.map((player) => player.id));
    if (bekannteSpieler.current) {
      const neu = players.filter((player) => !bekannteSpieler.current?.has(player.id));
      if (neu.length > 0 && lobby.activity?.phase === "spiel") {
        const namen = neu.map((player) => player.name).join(", ");
        setToast(neu.length === 1 ? `${namen} ist dazugekommen` : `${namen} sind dazugekommen`);
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 3600);
      }
    }
    bekannteSpieler.current = ids;
  }, [lobby.activity?.players, lobby.activity?.phase]);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";

  // prefers-reduced-motion an den Server melden; der kürzt die Auflösung auf 1,2 s.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let letzter: boolean | null = null;
    const senden = () => {
      const wert = mq.matches;
      if (wert === letzter) return;
      letzter = wert;
      void fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: lobby.code, action: "reduziert", reduziert: wert }),
        cache: "no-store",
      }).catch(() => {});
    };
    senden();
    const onChange = () => senden();
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
    else mq.addListener(onChange);
    return () => {
      if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", onChange);
      else mq.removeListener(onChange);
    };
  }, [lobby.code]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        rootRef.current?.contains(active) &&
        (active.tagName === "BUTTON" || active.tagName === "A")
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className="act-stage" ref={rootRef} data-act-stage={phase}>
      <ActivityTv
        code={lobby.code}
        initial={lobby.activity}
        onEnd={() => void control("end")}
        onClose={() => void control("close")}
        onNochmal={() => void control("nochmal")}
        onZurLobby={() => void control("zurLobby")}
        onJuryOverride={onJuryOverride}
        onBuzzerWertung={onBuzzerWertung}
        busy={busy}
        error={error}
      />
      <div
        className={testmodus ? "act-stage__bar act-stage__bar--test" : "act-stage__bar"}
        role="group"
        aria-label="Partie leiten"
      >
        {testmodus && phase === "spiel" && testJury ? (
          <>
            <button
              type="button"
              className="act-stage__btn act-stage__btn--primary"
              data-act-test-jury-ok
              disabled={busy}
              onClick={() => void control("testAktion", { testAction: "juryOk" })}
            >
              Stimmt (OK)
            </button>
            <button
              type="button"
              className="act-stage__btn"
              data-act-test-jury-verstoss
              disabled={busy}
              onClick={() => void control("testAktion", { testAction: "juryVerstoss" })}
            >
              Verstoß / Falsch
            </button>
          </>
        ) : null}
        {testmodus && phase === "spiel" && !testJury ? (
          <>
            <button
              type="button"
              className="act-stage__btn act-stage__btn--primary"
              data-act-test-erraten
              disabled={busy}
              onClick={() => void control("testAktion", { testAction: "erraten" })}
            >
              Erraten
            </button>
            <button
              type="button"
              className="act-stage__btn"
              data-act-test-weiter
              disabled={busy}
              onClick={() => void control("testAktion", { testAction: "weiter" })}
            >
              Nächste Karte
            </button>
          </>
        ) : null}
        {testmodus && phase === "zug_ende" ? (
          <button
            type="button"
            className="act-stage__btn act-stage__btn--primary"
            data-act-test-next
            disabled={busy}
            onClick={() => void control("testAktion", { testAction: "weiter" })}
          >
            Weiter
          </button>
        ) : null}
        {!testmodus && phase !== "ergebnis" ? (
          <button
            type="button"
            className="act-stage__btn"
            data-act-stage-action="end"
            disabled={busy}
            onClick={() => void control("end")}
          >
            Ende
          </button>
        ) : null}
        {!(testmodus && (phase === "ergebnis" || testJury)) ? (
          <button
            type="button"
            className="act-stage__btn"
            data-act-stage-action="close"
            disabled={busy}
            onClick={() => void control("close")}
          >
            Lobby schließen
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="act-stage__error" role="alert">
          {error}
        </p>
      ) : null}
      {origin && qrText
        ? createPortal(
            <>
              <aside className="act-join-qr" data-act-tv-join-qr aria-label="Mitspielen">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="act-join-qr__bild"
                  src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                  alt={`QR-Code ${qrText}`}
                  width={96}
                  height={96}
                  data-act-tv-join-qr-img
                />
                <span className="act-join-qr__code" data-act-tv-join-code>
                  {lobby.code}
                </span>
              </aside>
              {toast ? (
                <p className="act-late-toast" data-act-tv-late-toast role="status">
                  {toast}
                </p>
              ) : null}
            </>,
            document.body,
          )
        : null}
    </div>
  );
}

export default function ActivityTvApp({
  initialLobby,
  initialVersion,
}: {
  initialLobby: LobbyView | null;
  initialVersion: string;
}) {
  const [lobby, setLobby] = useState<LobbyView | null>(() => asActivityLobby(initialLobby));
  const [version] = useState(initialVersion);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openingRef = useRef(false);
  const lobbyRef = useRef<LobbyView | null>(lobby);
  const autoStartRef = useRef(false);
  // Live-Kanal: Team-, Bereit- und Spielerwechsel erscheinen sofort am TV.
  const { room: liveRoom } = useActivityRoom(lobby?.code ?? "", "tv", lobby?.activity ?? null);
  const liveLobby =
    lobby && liveRoom && liveRoom.code === lobby.code && liveRoom.phase !== "ergebnis"
      ? { ...lobby, activity: liveRoom }
      : lobby;

  useEffect(() => {
    lobbyRef.current = lobby;
  }, [lobby]);

  // Der Ruhebildschirm soll das Menü stehen lassen, solange Activity offen ist.
  useEffect(() => {
    const wake = () => window.dispatchEvent(new Event("tv-activity"));
    wake();
    window.addEventListener("keydown", wake);
    const id = window.setInterval(wake, 45_000);
    return () => {
      window.removeEventListener("keydown", wake);
      window.clearInterval(id);
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/lobby/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as StateResponse;
      const next = asActivityLobby(data.lobby);
      // Das Ergebnis blendet die Lobby-Ansicht aus (viewSession liefert dann
      // null); die Bühne zeigt es weiter an. Wurde die Lobby dagegen wirklich
      // geschlossen (z. B. von einem zweiten Tab oder über die Leitung), darf
      // der TV nicht in der alten Lobby hängen bleiben – er geht ins Menü.
      if (!next) {
        const previousCode = lobbyRef.current?.code ?? null;
        if (!previousCode) return;
        const stateRes = await fetch(`/api/activity/${previousCode}/state?view=tv`, {
          cache: "no-store",
        });
        if (!stateRes.ok) {
          setLobby(null);
          return;
        }
        const state = (await stateRes.json().catch(() => null)) as
          | { closed?: boolean }
          | null;
        if (state?.closed === true) setLobby(null);
        return;
      }
      setLobby(next);
      setError(null);
    } catch {
      // Kein Netz: der nächste Takt versucht es erneut.
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const startNew = useCallback(async () => {
    if (openingRef.current) return;
    openingRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/lobby/open", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "activity" }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        lobby?: LobbyView;
        error?: string | null;
      } | null;
      if (res.ok && data?.lobby) {
        setLobby(asActivityLobby(data.lobby));
      } else {
        setError(data?.error ?? "Die Lobby ließ sich nicht öffnen.");
      }
    } catch {
      setError("Keine Verbindung.");
    } finally {
      openingRef.current = false;
      setBusy(false);
    }
  }, []);

  // TV-Start: Activity-Kachel öffnet direkt die Lobby (?start=1).
  useEffect(() => {
    if (autoStartRef.current) return;
    autoStartRef.current = true;
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("start") !== "1") return;
    if (lobby) return;
    void startNew();
  }, [lobby, startNew]);

  const control = useCallback(
    async (action: string, extra: Record<string, unknown> = {}): Promise<boolean> => {
      if (!lobby || busy) return false;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/lobby/control", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: lobby.code, action, ...extra }),
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string | null;
          lobby?: LobbyView | null;
        } | null;
        if (!res.ok || !data?.ok) {
          setError(data?.error ?? "Das hat nicht geklappt.");
          return false;
        }
        if (action === "end" || action === "juryOverride" || action === "verstoss") {
          // Nach dem Ende (Sieg) liefert die Lobby null; den Endstand direkt
          // vom Activity-Kanal holen, damit das Siegesbild stehen bleibt.
          const stateRes = await fetch(`/api/activity/${lobby.code}/state?view=tv`, {
            cache: "no-store",
          });
          if (stateRes.ok) {
            const state = (await stateRes.json()) as LobbyView["activity"];
            if (state) {
              setLobby((previous) => (previous ? { ...previous, activity: state } : previous));
            } else if (data.lobby !== undefined) {
              setLobby(asActivityLobby(data.lobby));
            }
          } else if (data.lobby !== undefined) {
            setLobby(asActivityLobby(data.lobby));
          }
        } else if (action === "close") {
          setLobby(null);
        } else if (data.lobby !== undefined) {
          const nextLobby = asActivityLobby(data.lobby);
          if (nextLobby) setLobby(nextLobby);
        } else {
          await load();
        }
        return true;
      } catch {
        setError("Keine Verbindung.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, load, lobby],
  );

  const activity = liveLobby?.activity ?? null;

  if (!liveLobby || !activity) {
    return <ActivityMainMenu onStart={() => void startNew()} busy={busy} error={error} />;
  }

  if (activity.phase === "lobby") {
    return (
      <ActivityLobby lobby={liveLobby} control={control} busy={busy} error={error} />
    );
  }

  return (
    <ActivityStage
      lobby={liveLobby}
      control={control}
      busy={busy}
      error={error}
      onJuryOverride={(outcome) => void control("juryOverride", { outcome })}
      onBuzzerWertung={(outcome) => void control("buzzerWertung", { outcome })}
    />
  );
}
