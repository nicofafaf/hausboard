"use client";

import { useRef } from "react";
import { type LatLon, mapPoint, screenToGeo } from "@/lib/games/wo-liegt-was/logic";

export interface MapPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  gold?: boolean;
  mine?: boolean;
}

const ZOOM_LABEL = ["Welt", "Kontinent", "Region", "Stadt"];

function pointFromEvent(
  event: React.PointerEvent<SVGSVGElement>,
  center: { x: number; y: number },
  scale: number,
): LatLon {
  const rect = event.currentTarget.getBoundingClientRect();
  const screenX = ((event.clientX - rect.left) / rect.width) * 1000;
  const screenY = ((event.clientY - rect.top) / rect.height) * 500;
  return screenToGeo(screenX, screenY, center, scale);
}

export default function PinRoomMap({
  pins,
  draft,
  zoom,
  truth,
  onPin,
  onZoom,
  disabled,
  resolution,
  label,
}: {
  pins: MapPin[];
  draft: LatLon | null;
  zoom: number;
  truth?: LatLon | null;
  onPin?: (pin: LatLon) => void;
  onZoom: (delta: number) => void;
  disabled?: boolean;
  resolution?: boolean;
  label: string;
}) {
  const scale = resolution ? 1 : ([1, 2.4, 6, 14][zoom - 1] ?? 1);
  const draftPoint = draft ? mapPoint(draft.lat, draft.lon) : { x: 500, y: 250 };
  const truthPoint = truth ? mapPoint(truth.lat, truth.lon) : null;
  const center = resolution ? { x: 500, y: 250 } : zoom >= 3 ? draftPoint : { x: 500, y: 250 };
  const own = draft ? mapPoint(draft.lat, draft.lon) : null;
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);

  return (
    <div className={`wr-map${resolution ? " is-resolution" : ""}`}>
      <svg
        viewBox="0 0 1000 500"
        role="img"
        tabIndex={0}
        aria-label={`${label}. Zoomstufe ${resolution ? "Welt" : ZOOM_LABEL[zoom - 1]}.`}
        className="wr-map__svg"
        onPointerDown={(event) => {
          if (disabled || resolution || !onPin) return;
          const at = Date.now();
          const previous = lastTap.current;
          if (
            event.pointerType === "touch" &&
            previous &&
            at - previous.at < 320 &&
            Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 32
          ) {
            lastTap.current = null;
            onZoom(1);
            return;
          }
          lastTap.current = { at, x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
          onPin(pointFromEvent(event, center, scale));
        }}
        onPointerMove={(event) => {
          if (disabled || resolution || !onPin || event.buttons !== 1) return;
          onPin(pointFromEvent(event, center, scale));
        }}
        onDoubleClick={() => {
          if (!disabled && !resolution) onZoom(1);
        }}
      >
        <defs>
          <linearGradient id="wr-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#17384d" />
            <stop offset="100%" stopColor="#0b2333" />
          </linearGradient>
          <pattern id="wr-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1000" height="500" fill="url(#wr-sea)" />
        <rect width="1000" height="500" fill="url(#wr-grid)" />
        <g transform={`translate(${500 - center.x * scale} ${250 - center.y * scale}) scale(${scale})`}>
          <g className="wr-land">
            <path d="M110 110 L160 70 L225 85 L245 125 L220 175 L250 205 L230 265 L190 300 L150 270 L120 220 L85 185 Z" />
            <path d="M270 250 L320 275 L340 330 L315 395 L285 435 L260 390 L245 320 L250 280 Z" />
            <path d="M440 80 L520 60 L590 85 L640 75 L710 100 L780 95 L850 130 L900 170 L860 205 L800 215 L760 250 L700 235 L660 265 L610 240 L560 260 L520 230 L480 245 L445 205 L420 160 L405 115 Z" />
            <path d="M470 250 L520 245 L555 285 L545 345 L515 405 L485 385 L460 320 L455 275 Z" />
            <path d="M720 300 L770 290 L805 320 L790 365 L750 380 L720 350 Z" />
            <path d="M745 230 L770 220 L780 240 L760 255 Z" />
          </g>
          <g className="wr-graticule" aria-hidden="true">
            <path d="M0 125 H1000 M0 250 H1000 M0 375 H1000 M250 0 V500 M500 0 V500 M750 0 V500" />
          </g>
          {truthPoint
            ? pins.map((pin) => {
                const start = mapPoint(pin.lat, pin.lon);
                return (
                  <line
                    key={`flight-${pin.id}`}
                    className="wr-flight"
                    x1={start.x}
                    y1={start.y}
                    x2={truthPoint.x}
                    y2={truthPoint.y}
                  />
                );
              })
            : null}
          {truthPoint && own && pins.length === 0 ? (
            <line className="wr-flight" x1={own.x} y1={own.y} x2={truthPoint.x} y2={truthPoint.y} />
          ) : null}
          {pins.map((pin) => {
            const point = mapPoint(pin.lat, pin.lon);
            return (
              <g key={pin.id} className={`wr-flag${pin.mine ? " is-mine" : ""}${pin.gold ? " is-gold" : ""}`}>
                <circle cx={point.x} cy={point.y} r={5 / scale} />
                <path d={`M${point.x} ${point.y} v${-16 / scale} h${10 / scale}`} />
                <text x={point.x + 8 / scale} y={point.y - 12 / scale} fontSize={9 / scale}>
                  {pin.name}
                </text>
              </g>
            );
          })}
          {truthPoint ? (
            <g className="wr-flag is-truth">
              <circle cx={truthPoint.x} cy={truthPoint.y} r={6 / scale} />
              <text x={truthPoint.x + 9 / scale} y={truthPoint.y + 4 / scale} fontSize={10 / scale}>
                Wahrheit
              </text>
            </g>
          ) : null}
        </g>
        {!resolution && zoom >= 3 ? (
          <g className="wr-citydetail" aria-hidden="true" pointerEvents="none">
            <path d="M0 90 H1000 M0 180 H1000 M0 270 H1000 M0 360 H1000 M0 450 H1000" />
            <path d="M90 0 V500 M210 0 V500 M330 0 V500 M450 0 V500 M570 0 V500 M690 0 V500 M810 0 V500 M930 0 V500" />
            <path className="wr-river" d="M0 330 C180 300 260 360 430 330 S720 260 1000 300" />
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
      <div className="wr-map__hud">
        <span>{resolution ? "Welt" : ZOOM_LABEL[zoom - 1]}</span>
        <button type="button" onClick={() => onZoom(-1)} aria-label="Herauszoomen" disabled={disabled}>
          −
        </button>
        <button type="button" onClick={() => onZoom(1)} aria-label="Hineinzoomen" disabled={disabled}>
          +
        </button>
      </div>
    </div>
  );
}
