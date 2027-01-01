"use client";

import { armHausAudio } from "@/lib/audio/toene";

import Link from "next/link";
import { Icon } from "@/components/ui/hb";
import { useEffect, useRef, useState } from "react";
import type { PublicRoom } from "@/lib/games/engine";
import { FP_PHOTOS } from "@/lib/familieparty/design";
import {
  STAGE_LEAVE_MS,
  STAGE_TRANSITION_MS,
  isStageScene,
  stageSceneFromParam,
  type StageScene,
} from "@/lib/familieparty/stage-scenes";
import { useRoom } from "@/components/spiele/useRoom";
import FamiliePartyTv from "@/components/familieparty/FamiliePartyTv";
import FamiliePartyPad from "@/components/familieparty/FamiliePartyPad";
import { BrandCorner } from "@/components/brand";
import styles from "./FamiliePartyStage.module.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

function useSound() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      setOn(window.localStorage.getItem("fp-stage-sound") !== "off");
    } catch {
      // ohne Speicher bleibt Ton an
    }
  }, []);
  const toggle = () => {
    setOn((value) => {
      const next = !value;
      try {
        window.localStorage.setItem("fp-stage-sound", next ? "on" : "off");
      } catch {
        // ignorieren
      }
      return next;
    });
  };
  return { on, toggle };
}

function useFullscreen() {
  const s = sFuer(useSprache());
  const [full, setFull] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const toggle = async () => {
    setError(null);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const target = document.documentElement;
      if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else {
        setError(s("Die Bühne füllt das Fenster."));
      }
    } catch {
      setError(s("Vollbild ist hier nicht verfügbar. Die Bühne bleibt im Fenster."));
    }
  };
  return { full, error, toggle };
}

export default function FamiliePartyStage({
  viewerName,
  viewerGuest,
  viewerId,
  view = "play",
  initialCode,
  initialRoom,
}: {
  viewerName: string | null;
  viewerGuest: boolean;
  viewerId: string | null;
  view?: "play" | "tv";
  initialCode: string | null;
  initialRoom: PublicRoom | null;
}) {
  useEffect(() => {
    armHausAudio();
  }, []);

  const s = sFuer(useSprache());
  const reduced = useReducedMotion();
  const sound = useSound();
  const fullscreen = useFullscreen();
  const [scene, setScene] = useState<StageScene>(initialRoom ? "raum" : "start");
  const [fading, setFading] = useState(false);
  const [room, setRoom] = useState<PublicRoom | null>(initialRoom);
  // Runde BB: der Kindteil hört die Änderungen des Raums mit. Ohne das blieb
  // data-live nach dem Start auf false und das Handy zeigte den TV-Rahmen.
  const [liveNow, setLiveNow] = useState(Boolean(initialRoom && initialRoom.phase !== "lobby"));
  const [code, setCode] = useState<string | null>(initialCode);
  const sceneRef = useRef(scene);
  const transitionTimer = useRef<number | null>(null);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    // Ein Eintrag gehört der Bühne. Zurück landet auf der Bühne, nicht auf
    // einer neuen Seite; die Szenen bleiben im selben Dokument.
    const current = initialRoom ? "raum" : stageSceneFromParam(new URLSearchParams(window.location.search).get("szene"));
    sceneRef.current = current;
    setScene(current);
    history.replaceState({ stage: true, scene: current }, "", window.location.href);
    const onPop = (event: PopStateEvent) => {
      const next = (event.state as { stage?: boolean; scene?: string } | null)?.scene;
      if (isStageScene(next)) {
        sceneRef.current = next;
        setScene(next);
        return;
      }
      history.pushState({ stage: true, scene: sceneRef.current }, "", window.location.href);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [initialRoom]);

  const go = (next: StageScene, nextCode: string | null = code) => {
    if (next === sceneRef.current) return;
    const update = () => {
      sceneRef.current = next;
      setScene(next);
      const params = new URLSearchParams();
      params.set("szene", next);
      if (nextCode) params.set("code", nextCode);
      history.pushState({ stage: true, scene: next }, "", `?${params.toString()}`);
    };
    if (reduced) {
      update();
      return;
    }
    setFading(true);
    if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      update();
      setFading(false);
    }, STAGE_LEAVE_MS);
  };

  useEffect(
    () => () => {
      if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
    },
    [],
  );

  const inRoom = scene === "raum" && code && room;
  const lobbyHref = view === "tv" ? "/tv/lobby?kind=spiel" : "/verbinden";
  const live = Boolean(inRoom && room && (liveNow || room.phase !== "lobby"));

  return (
    <main
      className={styles.stage}
      data-spiel-shell="true"
      data-scene={scene}
      data-fading={fading ? "true" : "false"}
      data-live={live ? "true" : "false"}
      data-view={view}
      data-transition-ms={STAGE_TRANSITION_MS}
    >
      <div className={styles.art} style={{ backgroundImage: `url(${FP_PHOTOS.hero})` }} aria-hidden />
      <div className={styles.shade} aria-hidden />
      <div className={styles.grain} aria-hidden />

      <div className={styles.topline}>
        <span className={styles.mark}>FamilieParty</span>
        <BrandCorner className={styles.corner} />
        {scene !== "start" && !live ? (
          <button type="button" className={styles.back} onClick={() => go("start")}>
            <Icon name="chevron-left" size={22} /> {s("Menü")}
          </button>
        ) : null}
      </div>
      {live ? (
        <button type="button" className={styles.liveBack} onClick={() => go("start")}>
          <Icon name="chevron-left" size={22} /> {s("Menü")}
        </button>
      ) : null}

      <div className={styles.scene} key={scene} data-entering={fading ? "false" : "true"}>
        {scene === "start" ? (
          <StartScene
            viewerName={viewerName}
            view={view}
            lobbyHref={lobbyHref}
            onSingle={() => go("einzelspiel")}
            onSettings={() => go("einstellungen")}
          />
        ) : null}

        {scene === "raum" && code && room ? (
          <StageRoom
            key={code}
            code={code}
            initial={room}
            view={view}
            viewerId={viewerId}
            viewerName={viewerName}
            onLive={setLiveNow}
          />
        ) : null}

        {scene === "einstellungen" ? (
          <SettingsScene
            soundOn={sound.on}
            full={fullscreen.full}
            fullError={fullscreen.error}
            reduced={reduced}
            onSound={sound.toggle}
            onFullscreen={fullscreen.toggle}
            onBack={() => go("start")}
          />
        ) : null}

        {scene === "einzelspiel" ? <SingleScene onBack={() => go("start")} /> : null}
      </div>

      <div className={styles.chrome}>
        {!live ? (
          <button
            type="button"
            className={styles.chromeButton}
            onClick={sound.toggle}
            aria-pressed={sound.on}
            aria-label={s(sound.on ? "Ton ausschalten" : "Ton einschalten")}
          >
            <span aria-hidden><Icon name={sound.on ? "check" : "close"} size={18} /></span>
            <small>{s(sound.on ? "Ton" : "Stumm")}</small>
          </button>
        ) : null}
        <button
          type="button"
          className={styles.chromeButton}
          onClick={fullscreen.toggle}
          aria-pressed={fullscreen.full}
          aria-label={s(fullscreen.full ? "Vollbild verlassen" : "Vollbild öffnen")}
        >
          <span aria-hidden>▢</span>
          <small>{s(fullscreen.full ? "Bild" : "Vollbild")}</small>
        </button>
      </div>

      {fullscreen.error ? (
        <p className={styles.hint} role="status">
          {fullscreen.error}
        </p>
      ) : null}
      {reduced ? <span className={styles.reduced} aria-hidden /> : null}
    </main>
  );
}

function StartScene({
  viewerName,
  view,
  lobbyHref,
  onSingle,
  onSettings,
}: {
  viewerName: string | null;
  view: "play" | "tv";
  lobbyHref: string;
  onSingle: () => void;
  onSettings: () => void;
}) {
  const s = sFuer(useSprache());
  return (
    <section className={styles.start} aria-labelledby="fp-stage-title">
      <p className={styles.kicker}>{s("Ein Abend in Neckarsulm")}</p>
      <h1 id="fp-stage-title" className={styles.title}>
        FamilieParty
      </h1>
      <p className={styles.lead}>
        {s("Eine Stadtkarte, sechs Plätze, ein gemeinsamer Weg bis zur Schleuse.")}
        {viewerName ? ` ${s("Willkommen, {x}.", { x: viewerName })}` : ""}
      </p>
      <div className={styles.startGrid}>
        <Link className={styles.bigButton} href={lobbyHref} data-fp-lobby-open>
          <strong>{s("Partie starten")}</strong>
          <small>{s(view === "tv" ? "Lobby öffnen" : "Code vom TV eingeben")}</small>
        </Link>
        <Link className={styles.bigButton} href="/familieparty#fp-uebung">
          <strong>{s("Übungsrunde")}</strong>
          <small>{s("Ohne Einsatz probieren")}</small>
        </Link>
        <button type="button" className={styles.bigButton} onClick={onSingle}>
          <strong>{s("Einzelspiel")}</strong>
          <small>{s("Wo liegt was?")}</small>
        </button>
        <Link className={styles.bigButton} href="/familieparty/spiel/sofort">
          <strong>{s("Sofortspiel")}</strong>
          <small>{s("Ein Spiel, keine Partie")}</small>
        </Link>
        <button type="button" className={styles.bigButton} onClick={onSettings}>
          <strong>{s("Einstellungen")}</strong>
          <small>{s("Ton, Bild, Bewegung")}</small>
        </button>
      </div>
    </section>
  );
}

function StageRoom({
  code,
  initial,
  view,
  viewerId,
  viewerName,
  onLive,
}: {
  code: string;
  initial: PublicRoom;
  view: "play" | "tv";
  viewerId: string | null;
  viewerName: string | null;
  onLive?: (live: boolean) => void;
}) {
  const s = sFuer(useSprache());
  const room = useRoom(code, view, initial);
  const meId =
    viewerId ?? room.players.find((player) => player.name === viewerName)?.id ?? null;

  useEffect(() => {
    onLive?.(room.phase !== "lobby");
  }, [room.phase, onLive]);

  if (room.phase !== "lobby") {
    return (
      <div className={styles.live}>
        <div className={styles.liveTv}>
          <FamiliePartyTv code={code} initial={room} />
        </div>
        {view === "play" ? (
          <div className={styles.livePad}>
            {meId ? (
              <FamiliePartyPad
                room={room}
                meId={meId}
                isHost={room.hostId === meId}
                code={code}
              />
            ) : (
              <section className={styles.panel}>
                <p className={styles.kicker}>{s("Dein Platz")}</p>
                <h2>{s("Du bist noch nicht in dieser Runde.")}</h2>
                <p className={styles.leadSmall}>
                  {s("Tritt mit dem Code {x} bei. Am TV läuft die Stadtkarte weiter.", { x: code })}
                </p>
              </section>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="fp-stage-wait">
      <p className={styles.kicker}>{s("Lobby")}</p>
      <h2 id="fp-stage-wait">{s("Die Lobby ist am Fernseher.")}</h2>
      <p className={styles.leadSmall}>{s("Tritt mit dem Code vom TV bei.")}</p>
      <div className={styles.actions}>
        <Link className={styles.primaryButton} href="/verbinden">
          {s("Verbinden")}
        </Link>
      </div>
    </section>
  );
}

function SettingsScene({
  soundOn,
  full,
  fullError,
  reduced,
  onSound,
  onFullscreen,
  onBack,
}: {
  soundOn: boolean;
  full: boolean;
  fullError: string | null;
  reduced: boolean;
  onSound: () => void;
  onFullscreen: () => void;
  onBack: () => void;
}) {
  const s = sFuer(useSprache());
  return (
    <section className={styles.panel} aria-labelledby="fp-stage-settings">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>{s("Bühne")}</p>
          <h2 id="fp-stage-settings">{s("Einstellungen")}</h2>
        </div>
        <span className={styles.panelStep}>{s("Am Rand")}</span>
      </div>
      <div className={styles.settingList}>
        <div className={styles.setting}>
          <span>
            <strong>{s("Ton")}</strong>
            <small>{s(soundOn ? "an" : "aus")}</small>
          </span>
          <button type="button" className={styles.toggle} onClick={onSound} aria-pressed={soundOn}>
            {s(soundOn ? "Aus" : "An")}
          </button>
        </div>
        <div className={styles.setting}>
          <span>
            <strong>{s("Vollbild")}</strong>
            <small>{s(full ? "Bühne füllt den Bildschirm" : "Fenster")}</small>
          </span>
          <button type="button" className={styles.toggle} onClick={onFullscreen} aria-pressed={full}>
            {s(full ? "Verlassen" : "Öffnen")}
          </button>
        </div>
        <div className={styles.setting}>
          <span>
            <strong>{s("Bewegung")}</strong>
            <small>{s(reduced ? "reduziert · nur Blende" : "Kamera folgt der Szene")}</small>
          </span>
          <span className={styles.settingValue}>{s(reduced ? "reduziert" : "normal")}</span>
        </div>
      </div>
      {fullError ? <p className={styles.hint}>{fullError}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.primaryButton} onClick={onBack}>
          {s("Zurück zum Start")}
        </button>
      </div>
    </section>
  );
}

function SingleScene({ onBack }: { onBack: () => void }) {
  const s = sFuer(useSprache());
  return (
    <section className={styles.panel} aria-labelledby="fp-stage-single">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>{s("Einzelspiel")}</p>
          <h2 id="fp-stage-single">{s("Wo liegt was?")}</h2>
        </div>
        <span className={styles.panelStep}>{s("Karte")}</span>
      </div>
      <p className={styles.leadSmall}>
        {s("Foto ansehen, Fahne setzen, Distanz messen. Fünf Orte, keine Wertung, kein Eintrag.")}
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.quietButton} onClick={onBack}>
          {s("Zurück")}
        </button>
        <Link className={styles.primaryButton} href="/wo-liegt-was">
          {s("Einzelspiel öffnen")}
        </Link>
      </div>
    </section>
  );
}
