"use client";

import { useMemo, useRef, useState } from "react";
import { WORLD_PINS, type WorldPlace } from "@/lib/welt/places";
import { layoutPins, matchesPlace } from "@/lib/welt/map";
import {
  Icon,
  Karte,
  Leer,
  SekundaerKnopf,
  Symbolknopf,
  type IconName,
} from "@/components/ui/hb";
import "./world-diorama.css";

const CATEGORY_LABEL: Record<string, string> = {
  night: "Nacht",
  culture: "Kultur",
  food: "Essen",
  outdoor: "Draußen",
  sight: "Ort",
  transport: "Technik",
  seasonal: "Saison",
  personal: "Persönlich",
};

function categoryLabel(place: WorldPlace): string {
  return CATEGORY_LABEL[place.category] ?? "Ort";
}

function categoryIcon(category: string): IconName {
  switch (category) {
    case "night":
      return "moon";
    case "culture":
      return "book";
    case "food":
      return "plate";
    case "outdoor":
      return "sun";
    case "transport":
      return "settings";
    case "seasonal":
      return "crown";
    case "personal":
      return "user";
    default:
      return "home";
  }
}

function BaseMap() {
  return (
    <svg
      className="worldmap__svg"
      viewBox="0 0 1000 1000"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="worldmap-land" cx="45%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#f2efe9" />
          <stop offset="100%" stopColor="#f2efe9" />
        </radialGradient>
        <clipPath id="worldmap-clip">
          <circle cx="500" cy="500" r="468" />
        </clipPath>
        <pattern id="worldmap-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="rgba(154,163,173,.18)" strokeWidth="1" />
        </pattern>
      </defs>

      <circle cx="500" cy="500" r="475" fill="#0b0d10" />
      <circle cx="500" cy="500" r="468" fill="url(#worldmap-land)" />
      <g clipPath="url(#worldmap-clip)">
        <rect width="1000" height="1000" fill="url(#worldmap-grid)" />

        {/* Weinberge am Scheuerberg und östlich der Stadt */}
        <g className="worldmap__vine">
          <path d="M685 310q70-55 145 5l27 58-64 61-89-8-38-57z" />
          <path d="M715 405q55-20 91 23l-4 54-72 24-38-42z" />
          <path d="M630 250q38-32 82 5l5 49-58 25-38-34z" />
        </g>

        {/* Neckar und Sulm */}
        <path
          className="worldmap__river"
          d="M110 845 C205 790 238 750 315 724 S455 694 505 640 S595 505 665 430 S785 310 900 250"
        />
        <path
          className="worldmap__river worldmap__river--small"
          d="M690 430 C640 405 600 397 548 410 S470 448 430 448"
        />
        <text x="610" y="560" className="worldmap__water-label" transform="rotate(-31 610 560)">
          Neckar
        </text>
        <text x="540" y="370" className="worldmap__water-label" transform="rotate(-12 540 370)">
          Sulm
        </text>

        {/* Straßen und Stadtachsen */}
        <g className="worldmap__roads">
          <path d="M230 860 C300 730 390 610 505 500 S690 330 820 205" />
          <path d="M150 690 C300 660 405 620 505 500 S640 375 790 370" />
          <path d="M385 250 C430 375 460 470 505 500 S575 610 600 760" />
          <path d="M310 470 C390 455 455 465 505 500 S615 545 700 520" />
          <path d="M430 175 C470 280 485 380 505 500 S535 665 520 820" />
        </g>

        {/* Stadtgebiete */}
        <g className="worldmap__blocks">
          <path d="M250 620h80v55h-80zM340 610h70v45h-70zM420 590h65v50h-65zM500 570h80v58h-80zM600 540h64v46h-64z" />
          <path d="M285 720h95v48h-95zM402 700h72v46h-72zM500 672h66v44h-66zM590 650h70v40h-70z" />
          <path d="M390 430h80v52h-80zM485 420h72v46h-72zM575 400h60v42h-60zM650 370h58v38h-58z" />
          <path d="M450 300h68v38h-68zM535 285h58v36h-58zM610 270h54v34h-54zM680 255h48v30h-48z" />
        </g>

        {/* Grünflächen */}
        <g className="worldmap__parks">
          <ellipse cx="545" cy="315" rx="58" ry="34" />
          <ellipse cx="395" cy="390" rx="34" ry="24" />
          <ellipse cx="640" cy="690" rx="48" ry="30" />
        </g>

        <g className="worldmap__labels">
          <text x="235" y="785">Heilbronn</text>
          <text x="430" y="365">Neckarsulm</text>
          <text x="255" y="640">Böckingen</text>
          <text x="585" y="815">Horkheim</text>
          <text x="730" y="330">Scheuerberg</text>
        </g>
        <circle cx="500" cy="500" r="24" className="worldmap__center" />
      </g>

      <circle cx="500" cy="500" r="468" fill="none" stroke="rgba(201,162,39,.4)" strokeWidth="8" />
      <circle cx="500" cy="500" r="486" fill="none" stroke="rgba(201,162,39,.35)" strokeWidth="2" />
      <g className="worldmap__ticks">
        <path d="M500 10v28M500 962v28M10 500h28M962 500h28" />
        <path d="M147 147l20 20M833 833l20 20M853 147l-20 20M167 833l-20 20" />
      </g>
    </svg>
  );
}

function Pin({
  place,
  point,
  truth,
  selected,
  onSelect,
}: {
  place: WorldPlace;
  point: { x: number; y: number };
  truth: { x: number; y: number };
  selected: boolean;
  onSelect: (place: WorldPlace) => void;
}) {
  return (
    <button
      type="button"
      className={`worldmap__pin${selected ? " is-selected" : ""}`}
      style={{ left: `${point.x}%`, top: `${point.y}%` }}
      aria-label={`${place.name}, ${categoryLabel(place)}, ${place.photoPending ? "Foto folgt" : "Foto vorhanden"}`}
      aria-pressed={selected}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        // Tastatur/Reader: der fokussierte Pin gewinnt. Zeigerklicks löst
        // der Container über den nächstgelegenen Pin auf, weil sich bei
        // 88-px-Zielen auf dem Handy mehrere Trefferflächen überlappen.
        if (event.detail === 0) onSelect(place);
      }}
      data-category={place.category}
    >
      <span className="worldmap__pin-shape" aria-hidden="true">
        <Icon name={categoryIcon(place.category)} size={16} variant="filled" />
      </span>
      <span className="worldmap__pin-label">{place.name}</span>
      <span
        className={`worldmap__pin-photo${place.photoPending ? " is-pending" : " is-ready"}`}
        aria-hidden="true"
      />
      {Math.abs(point.x - truth.x) + Math.abs(point.y - truth.y) > 0.4 ? (
        <span className="worldmap__pin-leader" aria-hidden="true" />
      ) : null}
    </button>
  );
}

export default function WorldDiorama({ view = "tv" }: { view?: "tv" | "phone" }) {
  const [angle, setAngle] = useState(-14);
  const [zoom, setZoom] = useState(1);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState(
    "Weltkarte bereit. Pfeiltasten drehen, Plus und Minus zoomen.",
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef<number | null>(null);

  const filtered = useMemo(
    () => WORLD_PINS.filter((place) => matchesPlace(place, query)),
    [query],
  );
  const pins = useMemo(() => layoutPins(WORLD_PINS, angle, zoom), [angle, zoom]);
  const selected = WORLD_PINS.find((place) => place.id === selectedId) ?? null;

  function selectPlace(place: WorldPlace) {
    setSelectedId(place.id);
    setAnnouncement(
      `${place.name} ausgewählt. ${place.photoPending ? "Foto folgt." : "Foto vorhanden."} ${place.bestTime ?? ""}`.trim(),
    );
  }

  function changeZoom(delta: number) {
    setZoom((current) => {
      const next = Math.max(1, Math.min(1.3, current + delta * 0.3));
      setAnnouncement(`Zoom ${next <= 1 ? "Region" : "Stadt"}.`);
      return next;
    });
  }

  function rotate(delta: number) {
    setAngle((current) => {
      const next = ((current + delta) % 360 + 360) % 360;
      setAnnouncement(`Karte auf ${Math.round(next)} Grad gedreht.`);
      return next;
    });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      rotate(-12);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      rotate(12);
    } else if (event.key === "ArrowUp" || event.key === "+" || event.key === "=") {
      event.preventDefault();
      changeZoom(1);
    } else if (event.key === "ArrowDown" || event.key === "-") {
      event.preventDefault();
      changeZoom(-1);
    } else if (event.key === "/") {
      event.preventDefault();
      searchRef.current?.focus();
    } else if (event.key === "Escape") {
      setSelectedId(null);
      setAnnouncement("Auswahl geschlossen.");
    } else if (event.key === "Enter" && !selected && filtered[0]) {
      event.preventDefault();
      selectPlace(filtered[0]);
    }
  }

  return (
    <main className={`worldmap worldmap--${view}`}>
      <header className="worldmap__head">
        <div>
          <p className="worldmap__kicker">Neckarsulm · Heilbronn · Scheuerberg</p>
          <h1>Die Weltkarte</h1>
        </div>
        <p className="worldmap__lead">
          Zehn echte Orte, eine drehbare Scheibe. Kein Ort zeigt ein Foto, das er nicht hat.
        </p>
      </header>

      <div className="worldmap__layout">
        <div className="worldmap__stage-wrap">
        <section
          className="worldmap__stage"
          tabIndex={0}
          aria-label="Drehbare 2,5D-Karte. Pfeiltasten drehen, Plus und Minus zoomen, Schrägstrich öffnet die Suche. Zwei Finger zoomen."
          onKeyDown={onKeyDown}
          onWheel={(event) => {
            event.preventDefault();
            changeZoom(event.deltaY < 0 ? 1 : -1);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size === 1) {
              drag.current = { x: event.clientX };
            } else {
              drag.current = null;
              const [first, second] = [...pointers.current.values()];
              pinchDistance.current = Math.hypot(second.x - first.x, second.y - first.y);
            }
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!pointers.current.has(event.pointerId)) return;
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pointers.current.size >= 2) {
              const [first, second] = [...pointers.current.values()];
              const distance = Math.hypot(second.x - first.x, second.y - first.y);
              if (pinchDistance.current !== null && Math.abs(distance - pinchDistance.current) > 32) {
                changeZoom(distance > pinchDistance.current ? 1 : -1);
                pinchDistance.current = distance;
              }
              return;
            }
            if (!drag.current || event.buttons !== 1) return;
            const delta = event.clientX - drag.current.x;
            drag.current.x = event.clientX;
            rotate(delta * 0.4);
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId);
            if (pointers.current.size < 2) pinchDistance.current = null;
            drag.current = null;
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId);
            if (pointers.current.size < 2) pinchDistance.current = null;
            drag.current = null;
          }}
        >
          <div className="worldmap__shadow" aria-hidden="true" />
          <div
            className="worldmap__disc"
            style={{ transform: `rotate(${angle}deg) scaleY(.62) scale(${zoom})` }}
            aria-hidden="true"
          >
            <BaseMap />
          </div>

          <svg
            className="worldmap__leaders"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {pins.map((pin) => (
              <line
                key={pin.place.id}
                x1={pin.truth.x}
                y1={pin.truth.y}
                x2={pin.point.x}
                y2={pin.point.y}
              />
            ))}
          </svg>

          <div
            className="worldmap__pins"
            onClick={(event) => {
              if (event.detail === 0) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const x = ((event.clientX - rect.left) / rect.width) * 100;
              const y = ((event.clientY - rect.top) / rect.height) * 100;
              const nearest = pins.reduce((best, pin) => {
                const distance = Math.hypot(pin.point.x - x, pin.point.y - y);
                const bestDistance = Math.hypot(best.point.x - x, best.point.y - y);
                return distance < bestDistance ? pin : best;
              }, pins[0]);
              if (nearest) selectPlace(nearest.place);
            }}
          >
            {pins.map((pin) => (
              <Pin
                key={pin.place.id}
                place={pin.place}
                point={pin.point}
                truth={pin.truth}
                selected={pin.place.id === selectedId}
                onSelect={selectPlace}
              />
            ))}
          </div>

        </section>

        <div className="worldmap__hud">
            <Symbolknopf
              symbol="refresh"
              label="Karte nach links drehen"
              className="worldmap__hudbtn worldmap__hudbtn--left"
              onClick={() => rotate(-15)}
            />
            <SekundaerKnopf
              type="button"
              className="worldmap__hudbtn worldmap__hudbtn--zoom"
              aria-label="Herauszoomen"
              onClick={() => changeZoom(-1)}
            >
              −
            </SekundaerKnopf>
            <span>{zoom <= 1 ? "Region" : "Stadt"}</span>
            <SekundaerKnopf
              type="button"
              className="worldmap__hudbtn worldmap__hudbtn--zoom"
              aria-label="Hineinzoomen"
              onClick={() => changeZoom(1)}
            >
              +
            </SekundaerKnopf>
            <Symbolknopf
              symbol="refresh"
              label="Karte nach rechts drehen"
              className="worldmap__hudbtn worldmap__hudbtn--right"
              onClick={() => rotate(15)}
            />
          </div>
        <p className="worldmap__stage-hint">
            Ziehen dreht · +/− zoomt · Schrägstrich sucht · Enter wählt
        </p>
        </div>

        <aside className="worldmap__side">
          <label className="worldmap__search">
            <span>Ort suchen</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="z. B. Laube, Museum, Bockingen"
              autoComplete="off"
            />
          </label>

          <div className="worldmap__results" aria-label="Suchergebnisse">
            <p className="worldmap__result-count" aria-live="polite">
              {filtered.length} von {WORLD_PINS.length} Orten
            </p>
            {filtered.length === 0 ? (
              <Leer
                title="Kein Ort gefunden."
                text="Ändere den Suchbegriff oder leere die Suche."
                symbol="search"
              />
            ) : (
              filtered.map((place) => (
                <Karte
                  as="div"
                  key={place.id}
                  className={`worldmap__resultcard${place.id === selectedId ? " is-selected" : ""}`}
                >
                  <button
                    type="button"
                    className="worldmap__result"
                    onClick={() => selectPlace(place)}
                    aria-pressed={place.id === selectedId}
                  >
                    <span>
                      <strong>{place.name}</strong>
                      <small>
                        <Icon name={categoryIcon(place.category)} size={14} />
                        {categoryLabel(place)} · {place.area}
                      </small>
                    </span>
                    <em className={place.photoPending ? "is-pending" : "is-ready"}>
                      <Icon name={place.photoPending ? "clock" : "check"} size={14} />
                      {place.photoPending ? "Foto folgt" : "Foto vorhanden"}
                    </em>
                  </button>
                </Karte>
              ))
            )}
          </div>

          <Karte as="section" className="worldmap__detailcard" aria-live="polite">
            {selected ? (
              <>
                <div className="worldmap__detail-head">
                  <div>
                    <p className="worldmap__kicker">{categoryLabel(selected)}</p>
                    <h2>{selected.name}</h2>
                  </div>
                  <span
                    className={`worldmap__status${selected.photoPending ? " is-pending" : " is-ready"}`}
                  >
                    {selected.photoPending ? "Foto folgt" : "Foto vorhanden"}
                  </span>
                </div>

                {selected.photoPending ? (
                  <Karte as="div" className="worldmap__photostate" aria-label="Foto folgt">
                    <Icon name="compass" size={28} />
                    <strong>Foto folgt</strong>
                    <span>Für diesen Ort liegt noch kein geprüftes Bild vor.</span>
                  </Karte>
                ) : (
                  <img
                    className="worldmap__photo"
                    src={selected.photo?.src}
                    alt={selected.photo?.alt ?? selected.altText}
                  />
                )}

                <p className="worldmap__story">{selected.story}</p>
                {selected.pinNote ? <p className="worldmap__note">{selected.pinNote}</p> : null}

                <dl className="worldmap__facts">
                  <div>
                    <dt>Gute Zeit</dt>
                    <dd>{selected.bestTime}</dd>
                  </div>
                  <div>
                    <dt>Schlechte Zeit</dt>
                    <dd>{selected.avoidTime}</dd>
                  </div>
                  <div>
                    <dt>Öffnung</dt>
                    <dd>{selected.opening?.label}</dd>
                  </div>
                </dl>

                <ul className="worldmap__factlist">
                  {selected.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>

                {selected.opening?.source ? (
                  <a
                    className="worldmap__source"
                    href={selected.opening.source}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Icon name="link" size={14} />
                    Quelle: {selected.opening.source.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  </a>
                ) : null}
              </>
            ) : (
              <Leer
                title="Noch nichts ausgewählt."
                text="Tippe einen Pin an. Jeder Pin zeigt Fakten, Öffnungszeiten und die gute und schlechte Zeit. Die Suche findet auch „Bockingen“ ohne Umlaut."
                symbol="compass"
                action={
                  <SekundaerKnopf type="button" onClick={() => selectPlace(filtered[0] ?? WORLD_PINS[0])}>
                    Ersten Ort öffnen
                  </SekundaerKnopf>
                }
              />
            )}
          </Karte>
        </aside>
      </div>

      <p className="worldmap__announce" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
