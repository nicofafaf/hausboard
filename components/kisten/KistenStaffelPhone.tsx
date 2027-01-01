"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PackReel from "@/components/wochenpack/PackReel";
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
  vibrateStop,
} from "@/lib/kisten/klang";
import type { KistenDrawView, KistenOverview } from "@/lib/kisten/store";
import type { MythicKeyOverview } from "@/lib/mythic/store";
import { REEL_STOP_INDEX, STAGE_BY_ID, type ReelEntry } from "@/lib/wochenpack/stages";
import ChestArt from "./ChestArt";
import { Fehler, Icon, Leiste, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import { KistenProbability, KistenResult, KontoPanel, SoundButton } from "./KistenTeile";
import { useHausAudio } from "@/lib/audio/useHausAudio";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

type Phase = "choose" | "opening" | "reel" | "stop" | "mythic" | "result";

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function shortTime(name: string): string {
  return name.length > 28 ? `${name.slice(0, 27).trimEnd()}…` : name;
}

function chestShortLabel(label: string): string {
  return label.replace(/-?kiste$/i, "").trim();
}

function drawMeta(entry: KistenDrawView): string {
  if (entry.chestId === "mythic") return `${CHEST_BY_ID.mythic.label} · Mythic · Mit Schlüssel`;
  return `${CHEST_BY_ID[entry.chestId].label} · ${STAGE_BY_ID[entry.stage].word}${
    entry.pricePaid === 0 ? " · Gratis" : ` · ${entry.pricePaid} Taler`
  }`;
}

const MYTHIC_TIMING = {
  "--kk-mythic-total": `${mythicDurationFor()}ms`,
  "--kk-mythic-light": `${MYTHIC_LIGHT_BACK_MS}ms`,
  "--kk-mythic-strike": `${MYTHIC_STRIKE_MS}ms`,
  "--kk-mythic-unfold": `${MYTHIC_UNFOLD_MS}ms`,
} as React.CSSProperties;

export default function KistenStaffelPhone({
  initial,
}: {
  initial: KistenOverview;
}) {
  const s = sFuer(useSprache());
  const [phase, setPhase] = useState<Phase>(() => (initial.latest ? "result" : "choose"));
  const [overview, setOverview] = useState(initial);
  const [selected, setSelected] = useState<ChestId>(initial.latest?.chestId ?? "alltag");
  const [draw, setDraw] = useState<KistenDrawView | null>(initial.latest);
  const [reel, setReel] = useState<ReelEntry[] | null>(null);
  const { an: soundOn, setAn: setSoundOn } = useHausAudio();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const busyRef = useRef(false);
  const skipRef = useRef(false);
  const activeDrawRef = useRef<KistenDrawView | null>(null);
  const activeChestRef = useRef<ChestId>(initial.latest?.chestId ?? "alltag");
  const skipResolvers = useRef<Set<() => void>>(new Set());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer);
      skipResolvers.current.forEach((resolve) => resolve());
      skipResolvers.current.clear();
    };
  }, []);

  // Jede Phase ist eine Sache im Bild: oben beginnen.
  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [phase]);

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
    vibrateStop(true);
    const reduced = reducedMotion();
    setDraw(target);
    setReel(null);
    if (reduced) {
      setPhase("result");
      return;
    }
    setPhase("stop");
    const timer = window.setTimeout(() => setPhase("result"), STOP_HOLD_MS);
    timers.current.push(timer);
  }, []);

  const finishMythic = useCallback((target: KistenDrawView) => {
    playChestSound("mythic", "stop", soundRef.current);
    vibrateStop(true);
    setDraw(target);
    setReel(null);
    setPhase("result");
  }, []);

  const skip = useCallback(() => {
    const current = phaseRef.current;
    if (current !== "opening" && current !== "reel" && current !== "stop" && current !== "mythic") {
      return;
    }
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

  const startDraw = useCallback(
    async (requested?: ChestId) => {
      if (busyRef.current) return;
      const chestId = requested ?? selected;
      const keyChest = chestRequiresKey(chestId);
      unlockKistenTone();
      const reduced = reducedMotion();
      busyRef.current = true;
      skipRef.current = false;
      activeDrawRef.current = null;
      activeChestRef.current = chestId;
      setBusy(true);
      setError(null);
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
          throw new Error(data.error ?? s("Der Zug wurde nicht gespeichert."));
        }
        const nextDraw = data.draw;
        activeDrawRef.current = nextDraw;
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
          if (reduced || skipRef.current) {
            finishMythic(nextDraw);
            return;
          }
          await opening;
          finishMythic(nextDraw);
          return;
        }
        if (reduced || skipRef.current || !data.reel || data.reel.length === 0) {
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
            : s("Der Zug wurde nicht gespeichert. Versuche es erneut."),
        );
        setDraw(null);
        setPhase("choose");
        // Schlüsselstand nach Fehler auffrischen (z. B. kein Schlüssel mehr).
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

  const showHistoryDraw = (entry: KistenDrawView) => {
    setDraw(entry);
    setSelected(entry.chestId);
    setPhase("result");
  };

  const keys = overview.mythicKeys;
  const selectedChest = CHEST_BY_ID[selected];
  const price = chestPrice(selected, overview.freeAlltagUsed);
  const keyChest = chestRequiresKey(selected);
  const canAfford = canOpenChest(selected, overview.balance, overview.freeAlltagUsed, keys.available);
  const highlightPercent = highlightChancePercent(selected);
  const animating = phase === "opening" || phase === "reel" || phase === "stop";
  const activeStage = draw?.stage ?? null;

  return (
    <section
      className={`kkp kkp--${phase}`}
      data-phase={phase}
      data-chest={animating || phase === "result" || phase === "mythic" ? activeChestRef.current : selected}
      data-rare={draw && isRareStage(draw.stage) ? "true" : "false"}
      aria-label={s("Kistenstaffel")}
    >
      <p className="kkp__brand"><Icon name="chest" size={18} /> {s("Kistenstaffel")}</p>
      <header className="kkp__top">
        <SekundaerKnopf href="/essen/kisten" className="kkp__backbtn">
          <Icon name="chevron-left" size={18} /> {s("Kisten")}
        </SekundaerKnopf>
        <Zahlenanzeige value={overview.balance} label={s("Taler im Haushalt")} unit="Taler" className="kkp__taler" />
        <SoundButton on={soundOn} onToggle={() => setSoundOn(!soundOn)} variant="phone" />
      </header>

      {error ? <Fehler title={s("Der Zug wurde nicht gespeichert.")} text={error} /> : null}

      {phase === "choose" ? (
        <>
          <Leiste
            ariaLabel={s("Kiste wählen")}
            className="kkp__chests"
            value={selected}
            onSelect={(id) => setSelected(id as ChestId)}
            items={KISTEN_ORDER.map((id) => {
              const chest = CHEST_BY_ID[id];
              return { id, label: `${chest.order} ${s(chestShortLabel(chest.label))}` };
            })}
          />

          <KontoPanel keys={keys} variant="phone" />

          <div className="kkp__picked" data-material={selectedChest.material}>
            <div className="kkp__artwrap">
              <span className="kkp__beamline" aria-hidden />
              <ChestArt chestId={selected} state={canAfford ? "bereit" : "zu"} />
            </div>
            <div className="kkp__intro">
              <p className="kkp__kicker">
                Stufe {selectedChest.order} von {KISTEN_ORDER.length} · {selectedChest.materialWord}
              </p>
              <h1 className="kkp__name">{selectedChest.label}</h1>
              <p className="kkp__character">{selectedChest.character}</p>
              <p className="kkp__price">
                <strong>{priceLabel(selected, overview.freeAlltagUsed)}</strong>
                <span>
                  Highlight: {selectedChest.highlightWord} ·{" "}
                  {highlightPercent.toString().replace(".", ",")} %
                </span>
              </p>
            </div>
          </div>

          <section className="kkp__chances" aria-labelledby="kkp-chances-title">
            <h2 id="kkp-chances-title" className="kkp__h2">
              Offene Chancen
            </h2>
            <KistenProbability chestId={selected} variant="phone" />
            {keyChest ? (
              <p className="kkp__chance-note">
                <Icon name={keys.available > 0 ? "key" : "lock"} size={18} />{" "}
                {keys.available > 0
                  ? s("Mythic nur mit Schlüssel. Dazu garantiert ein mythisches Gericht mit eigener Krone.")
                  : s("Gesperrt: Mythic gibt es nur mit einem Mythic-Schlüssel.")}
              </p>
            ) : null}
          </section>

          <PrimaerKnopf
            type="button"
            className="kkp__draw"
            disabled={busy || !canAfford}
            onClick={() => void startDraw()}
          >
            <Icon name={keyChest ? (keys.available > 0 ? "key" : "lock") : "play"} size={20} />
            {keyChest
              ? keys.available > 0
                ? s("Mit Mythic-Schlüssel öffnen")
                : s("Kein Mythic-Schlüssel")
              : !canAfford
                ? `Zu wenig Taler · ${price} nötig`
                : price === 0
                  ? s("Ziehen · Gratis")
                  : `Ziehen · ${price} Taler`}
          </PrimaerKnopf>

          <SekundaerKnopf href="/chronik" className="kkp__chroniklink">
            <Icon name="book" size={18} /> Hauschronik ansehen
          </SekundaerKnopf>

          {overview.history.length > 0 ? (
            <section className="kkp__history" aria-labelledby="kkp-history-title">
              <h2 id="kkp-history-title" className="kkp__h2">
                Letzte Züge
              </h2>
              <ul className="kkp__historylist">
                {overview.history.slice(0, 5).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="kkp__historyitem"
                      onClick={() => showHistoryDraw(entry)}
                    >
                      <span className="kkp__historyname">{shortTime(entry.recipe.name)}</span>
                      <span className="kkp__historymeta">{drawMeta(entry)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="kkp__footnote">
              {s("Taler kommen nur aus erledigten Aufgaben. 1 Haushaltspunkt = 2 Taler.")}
            </p>
          )}
        </>
      ) : null}

      {phase === "mythic" ? (
        <div className="kkp__stage kkp__stage--mythic" data-mythic-step="light-strike-unfold" style={MYTHIC_TIMING} onClick={skip}>
          <p className="kkp__stagekicker">Mythic-Kiste · Licht fährt zurück</p>
          <div className="kkp__mythicscene">
            <span className="kkp__mythiclight" aria-hidden />
            <span className="kkp__mythicstrike" aria-hidden />
            <ChestArt chestId="mythic" open={false} />
            <span className="kkp__mythicgold" aria-hidden />
          </div>
          <p className="kkp__stagehint">Ein tiefer Schlag. Dann klappt das Gold auf.</p>
          <button type="button" className="kkp__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            Tippen zum Überspringen
          </button>
        </div>
      ) : null}

      {animating ? (
        <div className="kkp__stage" onClick={skip}>
          <p className="kkp__stagekicker">
            {phase === "opening"
              ? s("Die Kiste öffnet sich")
              : activeStage
                ? `${CHEST_BY_ID[activeChestRef.current].label} · ${STAGE_BY_ID[activeStage].word}`
                : s("Die Kiste öffnet sich")}
          </p>
          <div className={`kkp__scene${phase === "stop" ? " is-stopped" : ""}`} data-material={CHEST_BY_ID[activeChestRef.current].material}>
            <span className="kkp__scenecone" aria-hidden />
            <ChestArt chestId={activeChestRef.current} state={phase === "opening" ? "oeffnend" : "offen"} />
            {phase === "reel" && reel ? (
              <div className="kkp__reelwrap">
                <PackReel
                  key={activeDrawRef.current?.id ?? "reel"}
                  entries={reel}
                  stopIndex={REEL_STOP_INDEX}
                  duration={reelDurationFor(activeDrawRef.current?.stage ?? "alltag")}
                  onDone={onReelDone}
                  variant="phone"
                />
              </div>
            ) : null}
            {phase === "stop" && draw ? (
              <span className="kkp__flash" aria-hidden />
            ) : null}
          </div>
          <p className="kkp__stagehint">
            {phase === "stop" ? "Stopp" : s("Das Band läuft")}
          </p>
          <button type="button" className="kkp__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            Tippen zum Überspringen
          </button>
        </div>
      ) : null}

      {phase === "result" && draw ? (
        <div className="kkp__resultwrap">
          <KistenResult key={draw.id} draw={draw} variant="phone">
            <PrimaerKnopf
              type="button"
              className="kk-btn--phone"
              disabled={busy || !canOpenChest(draw.chestId, overview.balance, overview.freeAlltagUsed, keys.available)}
              onClick={() => void startDraw(draw.chestId)}
            >
              <Icon name="refresh" size={18} />
              {(() => {
                if (chestRequiresKey(draw.chestId)) {
                  return keys.available > 0 ? s("Erneut · Mythic-Schlüssel") : s("Kein Mythic-Schlüssel");
                }
                const again = chestPrice(draw.chestId, overview.freeAlltagUsed);
                if (overview.balance < again) return `Zu wenig Taler für eine neue Runde`;
                return again === 0
                  ? `Erneut · Gratis`
                  : `Erneut ${chestShortLabel(CHEST_BY_ID[draw.chestId].label)} · ${again} Taler`;
              })()}
            </PrimaerKnopf>
            <SekundaerKnopf
              type="button"
              className="kk-btn--phone"
              onClick={() => {
                setError(null);
                setPhase("choose");
              }}
            >
              <Icon name="chest" size={18} /> Andere Kiste wählen
            </SekundaerKnopf>
            <SekundaerKnopf href="/chronik" className="kk-btn--phone">
              <Icon name="book" size={18} /> Zur Hauschronik
            </SekundaerKnopf>
          </KistenResult>
        </div>
      ) : null}
    </section>
  );
}
