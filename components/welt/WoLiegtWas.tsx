"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_PLACES,
  type LatLon,
  type PinGameState,
  currentPlace,
  goldRadiusKm,
  haversineKm,
  mapPoint,
  nextPlace,
  pickPlaces,
  resolvePlace,
  screenToGeo,
  setPin,
  startZoom,
  totalScores,
  zoomStep,
} from "@/lib/welt/wo-liegt-was/logic";
import "./wo-liegt-was.css";
import { createWoLiegtWasRoomAction } from "@/lib/gameActions";
import { placeAvifSet } from "@/lib/bild/place";

const PLAYERS = [
  { id: "p:nico", name: "Nico" },
  { id: "p:selina", name: "Selina" },
  { id: "p:lukas", name: "Lukas" },
];

const ZOOM_LABEL = ["Welt", "Kontinent", "Region", "Stadt"];

function fromEvent(
  event: React.PointerEvent<SVGSVGElement>,
  center: { x: number; y: number },
  scale: number,
): LatLon {
  const rect = event.currentTarget.getBoundingClientRect();
  const screenX = ((event.clientX - rect.left) / rect.width) * 1000;
  const screenY = ((event.clientY - rect.top) / rect.height) * 500;
  return screenToGeo(screenX, screenY, center, scale);
}

function WorldMap({
  state,
  onPin,
  onZoom,
  onSubmit,
  tv,
  activeId,
  disabled,
}: {
  state: PinGameState;
  onPin: (pin: LatLon) => void;
  onZoom: (delta: number) => void;
  onSubmit: () => void;
  tv: boolean;
  activeId: string;
  disabled: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const place = currentPlace(state);
  const resolution = state.phase === "aufloesung";
  const scale = resolution ? 1 : ([1, 2.4, 6, 14][state.zoom - 1] ?? 1);
  const truth = mapPoint(place.lat, place.lon);
  const pin = state.pins[activeId] ?? { lat: 0, lon: 0 };
  const pinPoint = mapPoint(pin.lat, pin.lon);
  const region = place.bucket === "world" ? { x: 500, y: 250 } : mapPoint(51, 10);
  const center = resolution ? { x: 500, y: 250 } : state.zoom >= 3 ? pinPoint : region;
  const own = pinPoint;

  useEffect(() => {
    if (!tv) return;
    const onKey = (event: KeyboardEvent) => {
      if (disabled) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const stepLat = 180 / (scale * 18);
        const stepLon = 360 / (scale * 18);
        onPin({
          lat: Math.max(-90, Math.min(90, pin.lat + (event.key === "ArrowUp" ? stepLat : event.key === "ArrowDown" ? -stepLat : 0))),
          lon: Math.max(-180, Math.min(180, pin.lon + (event.key === "ArrowRight" ? stepLon : event.key === "ArrowLeft" ? -stepLon : 0))),
        });
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        onZoom(1);
      } else if (event.key === "-") {
        event.preventDefault();
        onZoom(-1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, onPin, onZoom, onSubmit, pin.lat, pin.lon, scale, tv]);

  return (
    <div className={`wlw-map${resolution ? " is-resolution" : ""}`}>
      <svg
        ref={svgRef}
        viewBox="0 0 1000 500"
        role="img"
        aria-label={`Vektorkarte, Zoomstufe ${ZOOM_LABEL[state.zoom - 1]}. ${resolution ? `Wahrheit: ${place.name}.` : "Eigene Fahne setzen."}`}
        onPointerDown={(event) => {
          if (disabled || resolution) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          onPin(fromEvent(event, center, scale));
        }}
        onPointerMove={(event) => {
          if (disabled || resolution || event.buttons !== 1) return;
          onPin(fromEvent(event, center, scale));
        }}
        onDoubleClick={() => !disabled && onZoom(1)}
        className="wlw-map__svg"
      >
        <defs>
          <linearGradient id="wlw-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9aa3ad" />
            <stop offset="100%" stopColor="#0b0d10" />
          </linearGradient>
          <pattern id="wlw-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1000" height="500" fill="url(#wlw-sea)" />
        <rect width="1000" height="500" fill="url(#wlw-grid)" />
        <g transform={`translate(${500 - center.x * scale} ${250 - center.y * scale}) scale(${scale})`}>
          <g className="wlw-land">
            <path d="M110 110 L160 70 L225 85 L245 125 L220 175 L250 205 L230 265 L190 300 L150 270 L120 220 L85 185 Z" />
            <path d="M270 250 L320 275 L340 330 L315 395 L285 435 L260 390 L245 320 L250 280 Z" />
            <path d="M440 80 L520 60 L590 85 L640 75 L710 100 L780 95 L850 130 L900 170 L860 205 L800 215 L760 250 L700 235 L660 265 L610 240 L560 260 L520 230 L480 245 L445 205 L420 160 L405 115 Z" />
            <path d="M470 250 L520 245 L555 285 L545 345 L515 405 L485 385 L460 320 L455 275 Z" />
            <path d="M720 300 L770 290 L805 320 L790 365 L750 380 L720 350 Z" />
            <path d="M745 230 L770 220 L780 240 L760 255 Z" />
          </g>
          <g className="wlw-graticule" aria-hidden="true">
            <path d="M0 125 H1000 M0 250 H1000 M0 375 H1000 M250 0 V500 M500 0 V500 M750 0 V500" />
          </g>
          {resolution ? (
            <>
              {PLAYERS.filter((player) => state.pins[player.id]).map((player) => {
                const point = mapPoint(state.pins[player.id].lat, state.pins[player.id].lon);
                return (
                  <g key={player.id} className="wlw-flag wlw-flag--other">
                    <circle cx={point.x} cy={point.y} r={5 / scale} />
                    <path d={`M${point.x} ${point.y} v${-16 / scale} h${10 / scale}`} />
                    <text x={point.x + 8 / scale} y={point.y - 12 / scale} fontSize={9 / scale}>
                      {player.name}
                    </text>
                  </g>
                );
              })}
              <line className="wlw-flight" x1={own.x} y1={own.y} x2={truth.x} y2={truth.y} />
              <g className="wlw-flag wlw-flag--truth">
                <circle cx={truth.x} cy={truth.y} r={6 / scale} />
                <text x={truth.x + 9 / scale} y={truth.y + 4 / scale} fontSize={10 / scale}>
                  {place.name}
                </text>
              </g>
            </>
          ) : (
            <g className="wlw-flag wlw-flag--own">
              <circle cx={pinPoint.x} cy={pinPoint.y} r={6 / scale} />
              <path d={`M${pinPoint.x} ${pinPoint.y} v${-20 / scale} h${12 / scale}`} />
            </g>
          )}
        </g>
        {!resolution && state.zoom >= 3 ? (
          <g className="wlw-citydetail" aria-hidden="true" pointerEvents="none">
            <path d="M0 90 H1000 M0 180 H1000 M0 270 H1000 M0 360 H1000 M0 450 H1000" />
            <path d="M90 0 V500 M210 0 V500 M330 0 V500 M450 0 V500 M570 0 V500 M690 0 V500 M810 0 V500 M930 0 V500" />
            <path className="wlw-river" d="M0 330 C180 300 260 360 430 330 S720 260 1000 300" />
            <rect x="105" y="105" width="88" height="58" />
            <rect x="225" y="105" width="88" height="58" />
            <rect x="345" y="105" width="88" height="58" />
            <rect x="465" y="105" width="88" height="58" />
            <rect x="585" y="105" width="88" height="58" />
            <rect x="705" y="105" width="88" height="58" />
            <rect x="825" y="105" width="88" height="58" />
            <rect x="105" y="195" width="88" height="58" />
            <rect x="225" y="195" width="88" height="58" />
            <rect x="345" y="195" width="88" height="58" />
            <rect x="465" y="195" width="88" height="58" />
            <rect x="585" y="195" width="88" height="58" />
            <rect x="705" y="195" width="88" height="58" />
            <rect x="825" y="195" width="88" height="58" />
            <rect x="105" y="375" width="88" height="58" />
            <rect x="345" y="375" width="88" height="58" />
            <rect x="585" y="375" width="88" height="58" />
            <rect x="825" y="375" width="88" height="58" />
          </g>
        ) : null}
      </svg>
      <div className="wlw-map__hud">
        <span>{resolution ? "Welt" : ZOOM_LABEL[state.zoom - 1]}</span>
        <button type="button" onClick={() => onZoom(-1)} aria-label="Herauszoomen" disabled={disabled}>
          −
        </button>
        <button type="button" onClick={() => onZoom(1)} aria-label="Hineinzoomen" disabled={disabled}>
          +
        </button>
      </div>
      <p className="wlw-map__hint">
        {resolution
          ? `Wahrheit: ${place.name} · Goldring bis ${goldRadiusKm(place.bucket) < 1 ? `${Math.round(goldRadiusKm(place.bucket) * 1000)} m` : `${goldRadiusKm(place.bucket)} km`}`
          : tv
            ? "Pfeiltasten bewegen, +/− zoomen, Enter setzt die Fahne."
            : "Ziehen setzt die Fahne · Doppeltipp zoomt."}
      </p>
    </div>
  );
}

export default function WoLiegtWas({
  view = "tv",
  practice = false,
  placeCount,
}: {
  view?: "tv" | "phone";
  practice?: boolean;
  placeCount?: number;
}) {
  const initial = useMemo(
    () =>
      pickPlaces(ALL_PLACES, practice ? 1 : placeCount ?? 2, {
        hasLocalPlayer: true,
        random: () => 0.42,
      }),
    [placeCount, practice],
  );
  const [state, setState] = useState<PinGameState>(() => {
    const now = Date.now();
    return {
      ...createInitial(initial, now),
      practice,
    };
  });
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (state.phase !== "aufloesung") return;
    const timer = window.setTimeout(() => {
      setActiveIndex(0);
      setState((current) => nextPlace(current, Date.now()));
    }, 5_000);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.index]);

  const active = PLAYERS[activeIndex];
  const place = currentPlace(state);
  const resolution = state.phase === "aufloesung";
  const finished = state.phase === "ende";
  const ownPin = state.pins[active.id];
  const ownSubmission = state.submissions.find((row) => row.playerId === active.id);
  const distance = ownSubmission?.distanceKm ?? (ownPin ? haversineKm(ownPin, place) : null);
  const radius = goldRadiusKm(place.bucket);
  const hasPhoto = place.photoPending !== true && Boolean(place.questionImage);

  function movePin(pin: LatLon) {
    setState((current) => setPin(current, active.id, pin, Date.now(), false));
  }

  function changeZoom(delta: number) {
    setState((current) => zoomStep(current, delta, Date.now()));
  }

  function submit() {
    if (state.phase !== "frage" || state.submitted[active.id]) return;
    const last = activeIndex + 1 >= PLAYERS.length;
    setState((current) => {
      const withPin = setPin(
        current,
        active.id,
        current.pins[active.id] ?? { lat: 0, lon: 0 },
        Date.now(),
        true,
      );
      return last
        ? resolvePlace(withPin, PLAYERS.map((player) => player.id), Date.now())
        : withPin;
    });
    if (!last) setActiveIndex(activeIndex + 1);
  }

  function next() {
    setActiveIndex(0);
    setState((current) => nextPlace(current, Date.now()));
  }

  if (finished) {
    const scores = totalScores(state, PLAYERS.map((player) => player.id));
    return (
      <main className="wlw wlw--end">
        <p className="wlw__kicker">Wo liegt was?</p>
        <h1>Durchgang geschafft</h1>
        <ul className="wlw__scores">
          {PLAYERS.map((player) => (
            <li key={player.id}>
              <span>{player.name}</span>
              <strong>{scores[player.id] ?? 0} Punkte</strong>
            </li>
          ))}
        </ul>
        {state.goldAwarded ? <p className="wlw__gold">Goldring: +2 Taler</p> : null}
        <a className="wlw__button" href="/familieparty">
          Zurück zum Menü
        </a>
      </main>
    );
  }

  return (
    <main className={`wlw wlw--${view}`}>
      <header className="wlw__head">
        <div>
          <p className="wlw__kicker">{practice ? "Übung · zählt nicht" : `Wo liegt was? · Ort ${state.index + 1} von ${state.places.length}`}</p>
          <h1>{practice ? place.name : "Wo liegt dieser Ort?"}</h1>
        </div>
        <p className="wlw__turn" role="status">
          {resolution ? "Auflösung" : `${active.name} setzt die Fahne`} · Zoom {resolution ? "Welt" : ZOOM_LABEL[state.zoom - 1]}
        </p>
        <div className="wlw__head-actions">
          <form action={createWoLiegtWasRoomAction}>
            <button type="submit" className="wlw__button">
              Neue Partie im Raum
            </button>
          </form>
          <a className="wlw__button wlw__map-link" href="/weltkarte">
            Karte entdecken
          </a>
        </div>
      </header>

      <div className="wlw__body">
        <figure className="wlw__photo" key={place.id}>
          {hasPhoto ? (
            <picture>
              {placeAvifSet((resolution && view === "tv" ? place.answerImage : place.questionImage) ?? "") ? (
                <source
                  type="image/avif"
                  srcSet={placeAvifSet((resolution && view === "tv" ? place.answerImage : place.questionImage) ?? "")}
                  sizes={view === "tv" ? "60vw" : "100vw"}
                />
              ) : null}
              <img
                src={resolution && view === "tv" ? place.answerImage : place.questionImage}
                alt={resolution && view === "tv" ? `${place.name}: ${place.altText}` : "Detailausschnitt des gesuchten Ortes"}
                width={1200}
                height={900}
                loading="eager"
                decoding="async"
                className={resolution && view === "tv" ? "is-answer" : "is-question"}
              />
            </picture>
          ) : (
            <div
              className="wlw__photo-placeholder"
              role="img"
              aria-label="Foto folgt: Für diesen Ort liegt noch kein geprüftes Bild vor."
            >
              <span>Foto folgt</span>
              <small>Für diesen Ort liegt noch kein geprüftes Bild vor.</small>
            </div>
          )}
          <figcaption>
            {hasPhoto
              ? resolution && view === "tv"
                ? place.name
                : "Ausschnitt aus dem gesuchten Ort."
              : "Foto folgt · kein geprüftes Bild, keine Behauptung."}
          </figcaption>
        </figure>
        <WorldMap
          state={state}
          onPin={movePin}
          onZoom={changeZoom}
          onSubmit={submit}
          tv={view === "tv"}
          activeId={active.id}
          disabled={resolution || state.submitted[active.id]}
        />
      </div>

      {view === "phone" && !resolution ? (
        <div className="wlw__phone">
          <p className="wlw__hint">
            Fahne setzen ist nur einmal möglich. Die Lösung siehst du hier nie.
          </p>
          <button
            type="button"
            className="wlw__flag-button"
            onClick={submit}
            disabled={state.submitted[active.id]}
          >
            Fahne setzen
          </button>
        </div>
      ) : null}

      {view === "tv" && !resolution ? (
        <p className="wlw__hint" aria-live="polite">
          {state.submitted[active.id] ? `${active.name} hat gesetzt.` : "Noch keine Fahne gesetzt."} Der TV zeigt keine fremden Fahnen vor der Auflösung.
        </p>
      ) : null}

      {resolution && view === "tv" ? (
        <section className="wlw__resolution" aria-live="assertive">
          <h2>{place.name}</h2>
          <p>{place.resolution}</p>
          <p className="wlw__distance">
            {distance === null
              ? "Keine Distanz."
              : `${distance < 1 ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1).replace(".", ",")} km`} · ${ownSubmission?.points ?? 0} Punkte${ownSubmission?.gold ? " · Goldring +2 Taler" : ""}`}
          </p>
          <ul className="wlw__flags">
            {state.submissions.map((row) => {
              const player = PLAYERS.find((entry) => entry.id === row.playerId);
              return (
                <li key={row.playerId}>
                  <span>{player?.name}</span>
                  <strong>{row.distanceKm < 1 ? `${Math.round(row.distanceKm * 1000)} m` : `${row.distanceKm.toFixed(1)} km`}</strong>
                  <em>{row.points} P{row.gold ? " · Gold" : ""}</em>
                </li>
              );
            })}
          </ul>
          <p className="wlw__hint">
            {state.goldAwarded ? `Goldring innerhalb ${radius < 1 ? `${Math.round(radius * 1000)} m` : `${radius} km`}: einmalig +2 Taler.` : `Goldring bis ${radius < 1 ? `${Math.round(radius * 1000)} m` : `${radius} km`} für +2 Taler.`}
          </p>
          <button type="button" className="wlw__button" onClick={next}>
            {state.index + 1 >= state.places.length ? "Runde beenden" : "Nächster Ort"}
          </button>
          {hasPhoto && place.answerImage ? (
            <picture>
              {placeAvifSet(place.answerImage) ? (
                <source type="image/avif" srcSet={placeAvifSet(place.answerImage)} sizes="60vw" />
              ) : null}
              <img className="wlw__answer-photo" src={place.answerImage} alt={`${place.name}: ${place.altText}`} width={1200} height={900} loading="lazy" decoding="async" />
            </picture>
          ) : (
            <div className="wlw__photo-placeholder wlw__photo-placeholder--answer">
              <span>Foto folgt</span>
              <small>Für diesen Ort liegt noch kein geprüftes Bild vor.</small>
            </div>
          )}
          {place.credit ? (
            <p className="wlw__credit">
              Bild: {place.credit.author} · {place.credit.license} ·{" "}
              <a href={place.credit.url} target="_blank" rel="noreferrer">
                {place.credit.source}
              </a>
            </p>
          ) : (
            <p className="wlw__credit">Noch kein Bildnachweis. Foto folgt.</p>
          )}
        </section>
      ) : null}

      {view === "phone" && resolution ? (
        <section className="wlw__phone-result" aria-live="polite">
          <p className="wlw__hint">Die Auflösung läuft am TV. Hier bleibt nur deine eigene Distanz.</p>
          <p className="wlw__distance">
            {distance === null
              ? "Keine Distanz."
              : `${distance < 1 ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1).replace(".", ",")} km`} · ${ownSubmission?.points ?? 0} Punkte`}
          </p>
        </section>
      ) : null}
    </main>
  );
}

function createInitial(places: ReturnType<typeof pickPlaces>, now: number): PinGameState {
  return {
    places,
    index: 0,
    zoom: places[0] ? startZoom(places[0]) : 1,
    zoomLockedUntil: 0,
    pins: {},
    submissions: [],
    scores: {},
    submitted: {},
    goldAwarded: false,
    phase: "frage",
    startedAt: now,
    practice: false,
  };
}
