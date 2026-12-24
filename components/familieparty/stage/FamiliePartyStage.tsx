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
import {
  createFamiliePartyStageAction,
  startFamiliePartyStageAction,
} from "@/lib/gameActions";
import { useRoom } from "@/components/spiele/useRoom";
import FamiliePartyTv from "@/components/familieparty/FamiliePartyTv";
import FamiliePartyPad from "@/components/familieparty/FamiliePartyPad";
import FpFigur from "@/components/familieparty/FpFigur";
import { BrandCorner } from "@/components/brand";
import styles from "./FamiliePartyStage.module.css";

type Setup = {
  mode: "family" | "duel" | "city" | "guests";
  durationMin: 15 | 20 | 30;
  maxPlayers: 2 | 3 | 4 | 5 | 6;
  practice: boolean;
};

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
        setError("Die Bühne füllt das Fenster.");
      }
    } catch {
      setError("Vollbild ist hier nicht verfügbar. Die Bühne bleibt im Fenster.");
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

  const reduced = useReducedMotion();
  const sound = useSound();
  const fullscreen = useFullscreen();
  const [scene, setScene] = useState<StageScene>(initialRoom ? "raum" : "start");
  const [fading, setFading] = useState(false);
  const [setup, setSetup] = useState<Setup>({
    mode: "family",
    durationMin: 20,
    maxPlayers: 4,
    practice: false,
  });
  const [room, setRoom] = useState<PublicRoom | null>(initialRoom);
  // Runde BB: der Kindteil hört die Änderungen des Raums mit. Ohne das blieb
  // data-live nach dem Start auf false und das Handy zeigte den TV-Rahmen.
  const [liveNow, setLiveNow] = useState(Boolean(initialRoom && initialRoom.phase !== "lobby"));
  const [code, setCode] = useState<string | null>(initialCode);
  const [notice, setNotice] = useState<string | null>(null);
  const sceneRef = useRef(scene);
  const transitionTimer = useRef<number | null>(null);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("uebung") === "1") {
      setSetup((current) => ({ ...current, practice: true }));
    }
  }, []);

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

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4_500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const go = (next: StageScene, nextCode: string | null = code) => {
    if (next === sceneRef.current) return;
    setNotice(null);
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

  const enterRoom = (nextRoom: PublicRoom) => {
    setRoom(nextRoom);
    setCode(nextRoom.code);
    go("raum", nextRoom.code);
  };

  const openMode = (practice: boolean) => {
    setSetup((current) => ({ ...current, practice }));
    go("modus");
  };

  const inRoom = scene === "raum" && code && room;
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
            <Icon name="chevron-left" size={22} /> Menü
          </button>
        ) : null}
      </div>
      {live ? (
        <button type="button" className={styles.liveBack} onClick={() => go("start")}>
          <Icon name="chevron-left" size={22} /> Menü
        </button>
      ) : null}

      <div className={styles.scene} key={scene} data-entering={fading ? "false" : "true"}>
        {scene === "start" ? (
          <StartScene
            viewerName={viewerName}
            onStart={() => openMode(false)}
            onPractice={() => openMode(true)}
            onSingle={() => go("einzelspiel")}
            onSettings={() => go("einstellungen")}
          />
        ) : null}

        {scene === "modus" ? (
          <ModeScene
            setup={setup}
            setSetup={setSetup}
            onBack={() => go("start")}
            onContinue={() => go("charaktere")}
          />
        ) : null}

        {scene === "charaktere" ? (
          <CharaktereScene
            setup={setup}
            viewerName={viewerName}
            viewerGuest={viewerGuest}
            onBack={() => go("modus")}
            onCreated={enterRoom}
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
            onBack={() => go("charaktere")}
            onNotice={setNotice}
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
            aria-label={sound.on ? "Ton ausschalten" : "Ton einschalten"}
          >
            <span aria-hidden><Icon name={sound.on ? "check" : "close"} size={18} /></span>
            <small>{sound.on ? "Ton" : "Stumm"}</small>
          </button>
        ) : null}
        <button
          type="button"
          className={styles.chromeButton}
          onClick={fullscreen.toggle}
          aria-pressed={fullscreen.full}
          aria-label={fullscreen.full ? "Vollbild verlassen" : "Vollbild öffnen"}
        >
          <span aria-hidden>▢</span>
          <small>{fullscreen.full ? "Bild" : "Vollbild"}</small>
        </button>
      </div>

      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}
      {!inRoom ? (
        <p className={styles.roomTag}>
          Neckarsulm · Raum FamilieParty · Code {code ?? "—"}
        </p>
      ) : null}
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
  onStart,
  onPractice,
  onSingle,
  onSettings,
}: {
  viewerName: string | null;
  onStart: () => void;
  onPractice: () => void;
  onSingle: () => void;
  onSettings: () => void;
}) {
  return (
    <section className={styles.start} aria-labelledby="fp-stage-title">
      <p className={styles.kicker}>Ein Abend in Neckarsulm</p>
      <h1 id="fp-stage-title" className={styles.title}>
        FamilieParty
      </h1>
      <p className={styles.lead}>
        Eine Stadtkarte, sechs Plätze, ein gemeinsamer Weg bis zur Schleuse.
        {viewerName ? ` Willkommen, ${viewerName}.` : ""}
      </p>
      <div className={styles.startGrid}>
        <button type="button" className={styles.bigButton} onClick={onStart} autoFocus>
          <strong>Partie starten</strong>
          <small>Modus, Dauer, Charaktere</small>
        </button>
        <button type="button" className={styles.bigButton} onClick={onPractice}>
          <strong>Übungsrunde</strong>
          <small>Ohne Einsatz probieren</small>
        </button>
        <button type="button" className={styles.bigButton} onClick={onSingle}>
          <strong>Einzelspiel</strong>
          <small>Wo liegt was?</small>
        </button>
        <Link className={styles.bigButton} href="/familieparty/spiel/sofort">
          <strong>Sofortspiel</strong>
          <small>Ein Spiel, keine Partie</small>
        </Link>
        <button type="button" className={styles.bigButton} onClick={onSettings}>
          <strong>Einstellungen</strong>
          <small>Ton, Bild, Bewegung</small>
        </button>
      </div>
    </section>
  );
}

function ModeScene({
  setup,
  setSetup,
  onBack,
  onContinue,
}: {
  setup: Setup;
  setSetup: React.Dispatch<React.SetStateAction<Setup>>;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <section className={styles.panel} aria-labelledby="fp-stage-mode">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>{setup.practice ? "Übungsrunde" : "Neue Partie"}</p>
          <h2 id="fp-stage-mode">Wie spielt ihr?</h2>
        </div>
        <span className={styles.panelStep}>01 / 02</span>
      </div>

      <div className={styles.modes} role="group" aria-label="Modus">
        {[
          { id: "family", title: "FamilieParty", hint: "Stadtkarte und Laterne" },
          { id: "duel", title: "Duell", hint: "Zwei Personen, ein Weg" },
          { id: "city", title: "Stadtrunde", hint: "Die Karte im Mittelpunkt" },
          { id: "guests", title: "Gästeabend", hint: "Gäste spielen mit" },
        ].map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={`${styles.mode}${setup.mode === entry.id ? ` ${styles.modeActive}` : ""}`}
            aria-pressed={setup.mode === entry.id}
            onClick={() => setSetup((current) => ({ ...current, mode: entry.id as Setup["mode"] }))}
          >
            <strong>{entry.title}</strong>
            <small>{entry.hint}</small>
          </button>
        ))}
      </div>

      <div className={styles.choices}>
        <div>
          <p className={styles.choiceLabel}>Dauer</p>
          <div className={styles.chips}>
            {[15, 20, 30].map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`${styles.chip}${setup.durationMin === minutes ? ` ${styles.chipActive}` : ""}`}
                aria-pressed={setup.durationMin === minutes}
                onClick={() => setSetup((current) => ({ ...current, durationMin: minutes as Setup["durationMin"] }))}
              >
                {minutes} Min.
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={styles.choiceLabel}>Plätze</p>
          <div className={styles.chips}>
            {[2, 3, 4, 5, 6].map((count) => (
              <button
                key={count}
                type="button"
                className={`${styles.chip}${setup.maxPlayers === count ? ` ${styles.chipActive}` : ""}`}
                aria-pressed={setup.maxPlayers === count}
                onClick={() => setSetup((current) => ({ ...current, maxPlayers: count as Setup["maxPlayers"] }))}
              >
                {count}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.quietButton} onClick={onBack}>
          Zurück
        </button>
        <button type="button" className={styles.primaryButton} onClick={onContinue}>
          Weiter zu den Charakteren
        </button>
      </div>
    </section>
  );
}

function CharaktereScene({
  setup,
  viewerName,
  viewerGuest,
  onBack,
  onCreated,
}: {
  setup: Setup;
  viewerName: string | null;
  viewerGuest: boolean;
  onBack: () => void;
  onCreated: (room: PublicRoom) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seats = Array.from({ length: setup.maxPlayers }, (_, index) => index);
  const name = viewerName ?? "Gast";

  const create = async () => {
    if (viewerGuest) {
      setError("Gäste eröffnen keine Runde. Tritt mit einem Code bei.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await createFamiliePartyStageAction({
        mode: setup.mode,
        durationMin: setup.durationMin,
        maxPlayers: setup.maxPlayers,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onCreated(result.initial);
    } catch {
      setError("Der Raum lässt sich gerade nicht öffnen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="fp-stage-characters">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>Charaktere</p>
          <h2 id="fp-stage-characters">Wer sitzt mit am Tisch?</h2>
        </div>
        <span className={styles.panelStep}>02 / 02</span>
      </div>
      <ul className={styles.seats} aria-label="Plätze">
        {seats.map((seat) => {
          const mine = seat === 0;
          return (
            <li key={seat} className={mine ? `${styles.seat} ${styles.seatMine}` : styles.seat}>
              <span className={styles.seatAvatar} aria-hidden>
                {mine ? name.slice(0, 1).toUpperCase() : "·"}
              </span>
              <span>
                <strong>{mine ? name : `Platz ${seat + 1}`}</strong>
                <small>{mine ? "Gastgeber-Person" : "frei"}</small>
              </span>
            </li>
          );
        })}
      </ul>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.quietButton} onClick={onBack}>
          Zurück
        </button>
        <button type="button" className={styles.primaryButton} onClick={create} disabled={busy}>
          {busy ? "Raum öffnet …" : setup.practice ? "Übungsrunde öffnen" : "Raum öffnen"}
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
  onBack,
  onNotice,
}: {
  code: string;
  initial: PublicRoom;
  view: "play" | "tv";
  viewerId: string | null;
  viewerName: string | null;
  onLive?: (live: boolean) => void;
  onBack: () => void;
  onNotice: (text: string | null) => void;
}) {
  const room = useRoom(code, view, initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
                <p className={styles.kicker}>Dein Platz</p>
                <h2>Du bist noch nicht in dieser Runde.</h2>
                <p className={styles.leadSmall}>
                  Tritt mit dem Code {code} bei. Am TV läuft die Stadtkarte weiter.
                </p>
              </section>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  const start = async () => {
    setBusy(true);
    setError(null);
    onNotice(null);
    try {
      const result = await startFamiliePartyStageAction(code);
      if (!result.ok) setError(result.error ?? "Die Partie kann noch nicht starten.");
    } catch {
      setError("Die Partie kann noch nicht starten.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="fp-stage-room">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>Raum geöffnet</p>
          <h2 id="fp-stage-room">Mitspielen</h2>
        </div>
        <span className={styles.panelStep}>
          {room.players.length} / {room.familieparty?.maxPlayers ?? 6}
        </span>
      </div>
      <p className={styles.roomCode}>{code}</p>
      <ul className={styles.roomPlayers} aria-label="Personen im Raum">
        {room.players.map((player) => (
          <li key={player.id}>
            <FpFigur name={player.name} seed={player.id} size={22} />
            <span>{player.name}</span>
            <small>{player.id === room.hostId ? "Gastgeber" : "dabei"}</small>
          </li>
        ))}
        {Array.from({ length: Math.max(0, (room.familieparty?.maxPlayers ?? 6) - room.players.length) }).map((_, index) => (
          <li key={`frei-${index}`} className={styles.freeSeat}>
            <span>Frei</span>
            <small>wartet</small>
          </li>
        ))}
      </ul>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.quietButton} onClick={onBack}>
          Zurück
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={start}
          disabled={busy || room.players.length < 2}
        >
          {busy ? "Startet …" : room.players.length < 2 ? "Warte auf die zweite Person" : "Partie starten"}
        </button>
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
  return (
    <section className={styles.panel} aria-labelledby="fp-stage-settings">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>Bühne</p>
          <h2 id="fp-stage-settings">Einstellungen</h2>
        </div>
        <span className={styles.panelStep}>Am Rand</span>
      </div>
      <div className={styles.settingList}>
        <div className={styles.setting}>
          <span>
            <strong>Ton</strong>
            <small>{soundOn ? "an" : "aus"}</small>
          </span>
          <button type="button" className={styles.toggle} onClick={onSound} aria-pressed={soundOn}>
            {soundOn ? "Aus" : "An"}
          </button>
        </div>
        <div className={styles.setting}>
          <span>
            <strong>Vollbild</strong>
            <small>{full ? "Bühne füllt den Bildschirm" : "Fenster"}</small>
          </span>
          <button type="button" className={styles.toggle} onClick={onFullscreen} aria-pressed={full}>
            {full ? "Verlassen" : "Öffnen"}
          </button>
        </div>
        <div className={styles.setting}>
          <span>
            <strong>Bewegung</strong>
            <small>{reduced ? "reduziert · nur Blende" : "Kamera folgt der Szene"}</small>
          </span>
          <span className={styles.settingValue}>{reduced ? "reduziert" : "normal"}</span>
        </div>
      </div>
      {fullError ? <p className={styles.hint}>{fullError}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.primaryButton} onClick={onBack}>
          Zurück zum Start
        </button>
      </div>
    </section>
  );
}

function SingleScene({ onBack }: { onBack: () => void }) {
  return (
    <section className={styles.panel} aria-labelledby="fp-stage-single">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.kicker}>Einzelspiel</p>
          <h2 id="fp-stage-single">Wo liegt was?</h2>
        </div>
        <span className={styles.panelStep}>Karte</span>
      </div>
      <p className={styles.leadSmall}>
        Foto ansehen, Fahne setzen, Distanz messen. Fünf Orte, keine Wertung, kein Eintrag.
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.quietButton} onClick={onBack}>
          Zurück
        </button>
        <Link className={styles.primaryButton} href="/wo-liegt-was">
          Einzelspiel öffnen
        </Link>
      </div>
    </section>
  );
}
