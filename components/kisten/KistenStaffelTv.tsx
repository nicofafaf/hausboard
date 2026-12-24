"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import PackReel from "@/components/wochenpack/PackReel";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import {
  CHEST_BY_ID,
  KISTEN_ORDER,
  MYTHIC_LIGHT_BACK_MS,
  MYTHIC_STRIKE_MS,
  MYTHIC_UNFOLD_MS,
  OPEN_MS,
  STOP_HOLD_MS,
  canOpenChest,
  chestPrice,
  chestRequiresKey,
  highlightChancePercent,
  isRareStage,
  mythicDurationFor,
  priceLabel,
  reelDurationFor,
  type ChestId,
} from "@/lib/kisten/staffel";
import {
  playChestSound,
  playReelPulse,
  unlockKistenTone,
} from "@/lib/kisten/klang";
import type { KistenDrawView, KistenOverview } from "@/lib/kisten/store";
import type { MythicKeyOverview } from "@/lib/mythic/store";
import { REEL_STOP_INDEX, STAGE_BY_ID, type ReelEntry } from "@/lib/wochenpack/stages";
import ChestArt from "./ChestArt";
import { KistenProbability, KistenResult, KontoPanel, SoundButton } from "./KistenTeile";
import { useHausAudio } from "@/lib/audio/useHausAudio";
import { BrandMark } from "@/components/brand";
import MomentOverlay from "@/components/moments/MomentOverlay";
import { weekTrophyMoment } from "@/lib/moments/moments";

type Phase = "choose" | "opening" | "reel" | "stop" | "mythic" | "result";

const POLL_MS = 3000;

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function chestShortLabel(label: string): string {
  return label.replace(/-?kiste$/i, "").trim();
}

/** Weiche Trennstellen für die schmale TV-Kartenreihe (nur Darstellung). */
const CHEST_TV_LABELS: Record<string, string> = {
  Nachttischkiste: "Nachttisch\u00ADkiste",
  Alltagskiste: "Alltags\u00ADkiste",
  Feierabendkiste: "Feier\u00ADabend\u00ADkiste",
  Festtagskiste: "Festtags\u00ADkiste",
  "Goldene Kiste": "Goldene Kiste",
  "Regenbogen-Kiste": "Regenbo\u00ADgen-Kiste",
  "Mythic-Kiste": "Mythic-Kiste",
};

function chestTvLabel(label: string): string {
  return CHEST_TV_LABELS[label] ?? label;
}

const MYTHIC_TIMING = {
  "--kk-mythic-total": `${mythicDurationFor()}ms`,
  "--kk-mythic-light": `${MYTHIC_LIGHT_BACK_MS}ms`,
  "--kk-mythic-strike": `${MYTHIC_STRIKE_MS}ms`,
  "--kk-mythic-unfold": `${MYTHIC_UNFOLD_MS}ms`,
} as React.CSSProperties;

export default function KistenStaffelTv({
  initial,
}: {
  initial: KistenOverview;
}) {
  const [phase, setPhase] = useState<Phase>(() => (initial.latest ? "result" : "choose"));
  const [overview, setOverview] = useState(initial);
  const [selected, setSelected] = useState<ChestId>("alltag");
  const [draw, setDraw] = useState<KistenDrawView | null>(initial.latest);
  const [reel, setReel] = useState<ReelEntry[] | null>(null);
  const { an: soundOn, setAn: setSoundOn } = useHausAudio();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [trophyOpen, setTrophyOpen] = useState(false);

  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const busyRef = useRef(false);
  const skipRef = useRef(false);
  const activeDrawRef = useRef<KistenDrawView | null>(initial.latest);
  const activeChestRef = useRef<ChestId>(initial.latest?.chestId ?? "alltag");
  const latestIdRef = useRef<string | null>(initial.latest?.id ?? null);
  const skipResolvers = useRef<Set<() => void>>(new Set());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer);
      skipResolvers.current.forEach((resolve) => resolve());
      skipResolvers.current.clear();
    };
  }, []);

  // Eigener Wochenpokal-Moment am TV: /tv/kisten?moment=pokal (bleibt ohne Datenquelle leer).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("moment") === "pokal") setTrophyOpen(true);
  }, []);

  const closeTrophy = () => {
    setTrophyOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has("moment")) {
      url.searchParams.delete("moment");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const waitSkippable = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      if (skipRef.current || ms <= 0) {
        resolve();
        return;
      }
      const finish = () => {
        window.clearTimeout(timer);
        skipResolvers.current.delete(finish);
        resolve();
      };
      const timer = window.setTimeout(finish, ms);
      skipResolvers.current.add(finish);
    });
  }, []);

  const finishStop = useCallback((target: KistenDrawView, chestId: ChestId) => {
    playChestSound(chestId, "stop", soundRef.current);
    setDraw(target);
    setReel(null);
    if (reducedMotion()) {
      setPhase("result");
      return;
    }
    setPhase("stop");
    const timer = window.setTimeout(() => setPhase("result"), STOP_HOLD_MS);
    timers.current.push(timer);
  }, []);

  const finishMythic = useCallback((target: KistenDrawView) => {
    playChestSound("mythic", "stop", soundRef.current);
    setDraw(target);
    setReel(null);
    setPhase("result");
  }, []);

  const skip = useCallback(() => {
    const current = phaseRef.current;
    if (current !== "opening" && current !== "reel" && current !== "stop" && current !== "mythic") return;
    skipRef.current = true;
    skipResolvers.current.forEach((resolve) => resolve());
    if (current === "mythic") {
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current = [];
      const target = activeDrawRef.current;
      if (target) finishMythic(target);
      return;
    }
    if (current === "reel" || current === "stop") {
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current = [];
      const target = activeDrawRef.current;
      if (target) finishStop(target, activeChestRef.current);
    }
  }, [finishMythic, finishStop]);

  const playDraw = useCallback(
    async (target: KistenDrawView, entries: ReelEntry[] | null) => {
      activeDrawRef.current = target;
      activeChestRef.current = target.chestId;
      setDraw(target);
      setSelected(target.chestId);
      skipRef.current = false;
      setReel(null);
      const keyChest = chestRequiresKey(target.chestId);
      setPhase(keyChest ? "mythic" : "opening");
      playChestSound(target.chestId, "open", soundRef.current);
      if (keyChest) {
        if (reducedMotion()) {
          finishMythic(target);
          return;
        }
        await waitSkippable(mythicDurationFor());
        if (!activeDrawRef.current) return;
        finishMythic(target);
        return;
      }
      await waitSkippable(OPEN_MS);
      if (reducedMotion() || skipRef.current || !entries || entries.length === 0) {
        finishStop(target, target.chestId);
        return;
      }
      setReel(entries);
      setPhase("reel");
      playReelPulse(target.stage, soundRef.current);
    },
    [finishMythic, finishStop, waitSkippable],
  );

  const startDraw = useCallback(
    async (requested?: ChestId) => {
      if (busyRef.current) return;
      const chestId = requested ?? selected;
      const keyChest = chestRequiresKey(chestId);
      unlockKistenTone();
      busyRef.current = true;
      setBusy(true);
      setError(null);
      activeDrawRef.current = null;
      activeChestRef.current = chestId;
      skipRef.current = false;
      setReel(null);
      setPhase(keyChest ? "mythic" : "opening");
      playChestSound(chestId, "open", soundRef.current);
      try {
        const responsePromise = fetch("/api/kisten", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chestId }),
        });
        const opening = waitSkippable(keyChest ? mythicDurationFor() : OPEN_MS);
        const response = await responsePromise;
        const data = (await response.json()) as {
          draw?: KistenDrawView;
          balance?: number;
          freeAlltagUsed?: boolean;
          mythicKeys?: MythicKeyOverview;
          reel?: ReelEntry[] | null;
          error?: string;
        };
        if (!response.ok || !data.draw) {
          throw new Error(data.error ?? "Der Zug wurde nicht gespeichert.");
        }
        const nextDraw = data.draw;
        activeDrawRef.current = nextDraw;
        latestIdRef.current = nextDraw.id;
        setDraw(nextDraw);
        setSelected(nextDraw.chestId);
        setOverview((current) => ({
          ...current,
          balance: typeof data.balance === "number" ? data.balance : current.balance,
          freeAlltagUsed: Boolean(data.freeAlltagUsed),
          mythicKeys: data.mythicKeys ?? current.mythicKeys,
          latest: nextDraw,
          history: [nextDraw, ...current.history.filter((entry) => entry.id !== nextDraw.id)].slice(0, 20),
        }));
        if (keyChest) {
          if (reducedMotion() || skipRef.current) {
            finishMythic(nextDraw);
            return;
          }
          await opening;
          finishMythic(nextDraw);
          return;
        }
        if (reducedMotion() || skipRef.current || !data.reel || data.reel.length === 0) {
          finishStop(nextDraw, chestId);
          return;
        }
        await opening;
        if (skipRef.current) {
          finishStop(nextDraw, chestId);
          return;
        }
        setReel(data.reel);
        setPhase("reel");
        playReelPulse(nextDraw.stage, soundRef.current);
      } catch (drawError) {
        setError(
          drawError instanceof Error
            ? drawError.message
            : "Der Zug wurde nicht gespeichert. Versuche es erneut.",
        );
        setDraw(null);
        setPhase("choose");
        try {
          const refreshed = await fetch("/api/kisten", { cache: "no-store" });
          if (refreshed.ok) {
            const fresh = (await refreshed.json()) as KistenOverview;
            setOverview((current) => ({ ...current, mythicKeys: fresh.mythicKeys, balance: fresh.balance }));
          }
        } catch {
          // Kein Netz: der bisherige Stand bleibt.
        }
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [finishMythic, finishStop, selected, waitSkippable],
  );

  const onReelDone = useCallback(() => {
    if (phaseRef.current !== "reel") return;
    const target = activeDrawRef.current;
    if (!target) return;
    finishStop(target, activeChestRef.current);
  }, [finishStop]);

  // Handy zieht, TV zeigt den neuen Zug mit derselben Animation.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible" || busyRef.current) return;
      try {
        const response = await fetch("/api/kisten", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as KistenOverview & { reel?: ReelEntry[] | null };
        if (!alive) return;
        setOverview((current) => ({
          ...current,
          balance: data.balance,
          freeAlltagUsed: data.freeAlltagUsed,
          mythicKeys: data.mythicKeys ?? current.mythicKeys,
          latest: data.latest,
          history: data.history,
        }));
        if (data.latest && data.latest.id !== latestIdRef.current) {
          latestIdRef.current = data.latest.id;
          if (phaseRef.current === "choose" || phaseRef.current === "result") {
            busyRef.current = true;
            setBusy(true);
            try {
              await playDraw(data.latest, data.reel ?? null);
            } finally {
              busyRef.current = false;
              setBusy(false);
            }
          }
        }
      } catch {
        // Kein Netz: nächster Versuch in 3 s.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [playDraw]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        setSelected((current) => {
          const index = KISTEN_ORDER.indexOf(current);
          const step = event.key === "ArrowLeft" ? -1 : 1;
          return KISTEN_ORDER[(index + step + KISTEN_ORDER.length) % KISTEN_ORDER.length];
        });
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      const phaseNow = phaseRef.current;
      const target = event.target as HTMLElement | null;
      const onButton = target?.tagName === "BUTTON" || target?.tagName === "A";
      if (phaseNow === "opening" || phaseNow === "reel" || phaseNow === "stop" || phaseNow === "mythic") {
        event.preventDefault();
        skip();
      } else if (phaseNow === "result") {
        event.preventDefault();
        setPhase("choose");
      } else if (phaseNow === "choose" && !onButton) {
        event.preventDefault();
        void startDraw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skip, startDraw]);

  const keys = overview.mythicKeys;
  const selectedChest = CHEST_BY_ID[selected];
  const keyChest = chestRequiresKey(selected);
  const canAfford = canOpenChest(selected, overview.balance, overview.freeAlltagUsed, keys.available);
  const animating = phase === "opening" || phase === "reel" || phase === "stop";

  return (
    <main
      className={`kkv kkv--${phase} tvframe`}
      data-phase={phase}
      data-chest={animating || phase === "result" || phase === "mythic" ? activeChestRef.current : selected}
      data-rare={draw && isRareStage(draw.stage) ? "true" : "false"}
      aria-label="Kistenstaffel am TV"
    >
      <TvFace topic="kisten" />
      <header className="kkv__top tvframe__head">
        <span className="kkv__brand"><BrandMark size={32} variant="brass" /> Kistenstaffel</span>
        <span className="kkv__taler"><Icon name="coin" size={24} /> {overview.balance} Taler</span>
        <span className="kkv__taler kkv__keys">Mythic-Schlüssel: {keys.available}</span>
        <TvClock />
        <SoundButton on={soundOn} onToggle={() => setSoundOn(!soundOn)} variant="tv" />
      </header>

      {error ? (
        <p className="kkv__error" role="alert">
          {error}
        </p>
      ) : null}

      {phase === "choose" ? (
        <>
          <nav className="kkv__chests" aria-label="Kiste wählen">
            {KISTEN_ORDER.map((id) => {
              const chest = CHEST_BY_ID[id];
              return (
                <button
                  key={id}
                  type="button"
                  className={`kkv__chest${selected === id ? " is-active" : ""}`}
                  data-material={chest.material}
                  aria-pressed={selected === id}
                  onClick={() => setSelected(id)}
                >
                  <span className="kkv__chestno">Stufe {chest.order}</span>
                  <strong>{chestTvLabel(chest.label)}</strong>
                  <span className="kkv__chestprice">
                    {id === "mythic"
                      ? keys.available > 0
                        ? "Mit Schlüssel"
                        : "Kein Schlüssel"
                      : id === "alltag"
                        ? overview.freeAlltagUsed
                          ? "15 Taler"
                          : "Gratis"
                        : `${chest.price} Taler`}
                  </span>
                </button>
              );
            })}
          </nav>
          <section className="kkv__picked" data-material={selectedChest.material}>
            <div className="kkv__artwrap">
              <span className="kkv__beamline" aria-hidden />
              <ChestArt chestId={selected} state={canOpenChest(selected, overview.balance, overview.freeAlltagUsed, overview.mythicKeys.available) ? "bereit" : "zu"} />
            </div>
            <div className="kkv__intro">
              <p className="kkv__kicker">
                <Icon name="chest" size={22} /> Stufe {selectedChest.order} von {KISTEN_ORDER.length} · {selectedChest.materialWord}
              </p>
              <h1 className="kkv__name">{selectedChest.label}</h1>
              <p className="kkv__character">{selectedChest.character}</p>
              <p className="kkv__price">
                <strong>{priceLabel(selected, overview.freeAlltagUsed)}</strong>
                <span>
                  Highlight: {selectedChest.highlightWord} ·{" "}
                  {highlightChancePercent(selected).toString().replace(".", ",")} %
                </span>
              </p>
              <KistenProbability chestId={selected} variant="tv" />
              <KontoPanel keys={keys} variant="tv" />
              <div className="kkv__actions">
                <button
                  type="button"
                  className="kkv__draw"
                  disabled={busy || !canAfford}
                  onClick={() => void startDraw()}
                >
                  {keyChest
                    ? keys.available > 0
                      ? "Mit Mythic-Schlüssel öffnen"
                      : "Kein Mythic-Schlüssel"
                    : !canAfford
                      ? `Zu wenig Taler · ${chestPrice(selected, overview.freeAlltagUsed)} nötig`
                      : chestPrice(selected, overview.freeAlltagUsed) === 0
                        ? "Ziehen · Gratis"
                        : `Ziehen · ${chestPrice(selected, overview.freeAlltagUsed)} Taler`}
                </button>
                <Link className="kkv__chronik" href="/tv/chronik">
                  <Icon name="book" size={24} /> Hauschronik
                </Link>
              </div>
            </div>
          </section>
          <p className="kkv__hint">Pfeiltasten wählen · OK zieht</p>
        </>
      ) : null}

      {phase === "mythic" ? (
        <section
          className="kkv__stage kkv__stage--mythic"
          data-mythic-step="light-strike-unfold"
          style={MYTHIC_TIMING}
          onClick={skip}
        >
          <p className="kkv__stagekicker">Mythic-Kiste · Licht fährt zurück</p>
          <div className="kkv__mythicscene">
            <span className="kkv__mythiclight" aria-hidden />
            <span className="kkv__mythicstrike" aria-hidden />
            <ChestArt chestId="mythic" open={false} />
            <span className="kkv__mythicgold" aria-hidden />
          </div>
          <p className="kkv__mythichint">Ein tiefer Schlag. Dann klappt das Gold auf.</p>
          <button type="button" className="kkv__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            OK zum Überspringen
          </button>
        </section>
      ) : null}

      {animating ? (
        <section className="kkv__stage" onClick={skip}>
          <p className="kkv__stagekicker">
            {phase === "opening"
              ? "Die Kiste öffnet sich"
              : draw
                ? `${CHEST_BY_ID[activeChestRef.current].label} · ${STAGE_BY_ID[draw.stage].word}`
                : "Die Kiste öffnet sich"}
          </p>
          <div className={`kkv__scene${phase === "stop" ? " is-stopped" : ""}`} data-material={CHEST_BY_ID[activeChestRef.current].material}>
            <span className="kkv__scenecone" aria-hidden />
            <ChestArt chestId={activeChestRef.current} state={phase === "opening" ? "oeffnend" : "offen"} />
            {phase === "reel" && reel ? (
              <div className="kkv__reelwrap">
                <PackReel
                  key={activeDrawRef.current?.id ?? "reel"}
                  entries={reel}
                  stopIndex={REEL_STOP_INDEX}
                  duration={reelDurationFor(activeDrawRef.current?.stage ?? "alltag")}
                  onDone={onReelDone}
                  variant="tv"
                />
              </div>
            ) : null}
            {phase === "stop" ? <span className="kkv__flash" aria-hidden /> : null}
          </div>
          <button type="button" className="kkv__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            OK zum Überspringen
          </button>
        </section>
      ) : null}

      {phase === "result" && draw ? (
        <KistenResult key={draw.id} draw={draw} variant="tv">
          <PrimaerKnopf
            className="kk-btn kk-btn--tv"
            disabled={busy || !canOpenChest(draw.chestId, overview.balance, overview.freeAlltagUsed, keys.available)}
            onClick={() => void startDraw(draw.chestId)}
          >
            {(() => {
              if (chestRequiresKey(draw.chestId)) {
                return keys.available > 0 ? "Erneut · Mythic-Schlüssel" : "Kein Mythic-Schlüssel";
              }
              const again = chestPrice(draw.chestId, overview.freeAlltagUsed);
              if (overview.balance < again) return "Zu wenig Taler";
              return again === 0 ? "Erneut · Gratis" : `Erneut · ${again} Taler`;
            })()}
          </PrimaerKnopf>
          <SekundaerKnopf
            className="kk-btn kk-btn--tv"
            onClick={() => {
              setError(null);
              setPhase("choose");
            }}
          >
            Kiste wählen
          </SekundaerKnopf>
          <SekundaerKnopf className="kk-btn kk-btn--tv" href="/tv/chronik">
            Hauschronik
          </SekundaerKnopf>
        </KistenResult>
      ) : null}

      {trophyOpen ? (
        <MomentOverlay
          moment={weekTrophyMoment(null)}
          onClose={closeTrophy}
          variant="tv"
        />
      ) : null}
    </main>
  );
}
