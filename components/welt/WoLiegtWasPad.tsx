"use client";

import { useEffect, useRef, useState } from "react";
import { pinNextAction, pinSetAction, restartGameRoomAction } from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import type { LatLon } from "@/lib/welt/wo-liegt-was/logic";
import { useRoom } from "../spiele/useRoom";
import PinRoomMap, { type MapPin } from "./PinRoomMap";
import "./woliegtwas-room.css";

function useLeft(endsAt: number | null): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (endsAt === null) {
      setLeft(0);
      return;
    }
    const update = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  return left;
}

export default function WoLiegtWasPad({
  code,
  initial,
  meId,
  isHost,
}: {
  code: string;
  initial: PublicRoom;
  meId: string;
  isHost: boolean;
}) {
  const room = useRoom(code, "play", initial);
  const pin = room.woliegtwas;
  const [draft, setDraft] = useState<LatLon | null>({ lat: 0, lon: 0 });
  const [zoom, setZoom] = useState(1);
  const lockedUntil = useRef(0);
  const lastIndex = useRef<number>(-1);
  const left = useLeft(pin?.endsAt ?? null);

  useEffect(() => {
    if (!pin) return;
    if (lastIndex.current !== pin.index) {
      lastIndex.current = pin.index;
      setDraft(pin.ownPin);
      setZoom(pin.zoomStart ?? 1);
    }
  }, [pin]);

  if (!pin) return null;

  function changeZoom(delta: number) {
    const now = Date.now();
    if (now < lockedUntil.current) return;
    const next = Math.max(1, Math.min(4, zoom + Math.sign(delta)));
    if (next === zoom) return;
    lockedUntil.current = now + 600;
    setZoom(next);
  }

  if (pin.phase === "ergebnis") {
    return (
      <div className="wr-pad">
        <p className="wr-pad__kicker">Wo liegt was? · Ergebnis</p>
        <h2>Durchgang vorbei</h2>
        <ol className="wr-scores">
          {room.ranking.map((row) => (
            <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
              <span>{row.name}</span>
              <strong>{row.label}</strong>
            </li>
          ))}
        </ol>
        {isHost ? (
          <form action={restartGameRoomAction}>
            <input type="hidden" name="code" value={code} />
            <button className="wr-button" type="submit">
              Noch einmal
            </button>
          </form>
        ) : (
          <p className="wr-hint">Die Gastgeber-Person startet eine neue Runde.</p>
        )}
      </div>
    );
  }

  const resolution = pin.phase === "aufloesung";
  const pins: MapPin[] = draft
    ? [{ id: meId, name: "Deine Fahne", lat: draft.lat, lon: draft.lon, mine: true }]
    : [];

  return (
    <div className="wr-pad">
      <header className="wr-pad__head">
        <div>
          <p className="wr-pad__kicker">
            Raum {room.code} · Ort {pin.index + 1} von {pin.total}
          </p>
          <h2>{resolution ? "Auflösung am TV" : "Setze deine Fahne"}</h2>
        </div>
        <p className="wr-pad__timer" role="status" aria-live="polite">
          {resolution ? "5 s" : `${left} s`}
        </p>
      </header>

      {!resolution && pin.endsAt !== null ? (
        <div className="wr-timebar" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(100, (left / 25) * 100))}%` }} />
        </div>
      ) : null}

      <PinRoomMap
        pins={pins}
        draft={draft}
        zoom={zoom}
        onPin={resolution ? undefined : setDraft}
        onZoom={changeZoom}
        disabled={resolution || pin.submitted}
        resolution={false}
        label="Deine Karte"
      />

      <div className="wr-pad__actions">
        <form action={pinSetAction} className="wr-pad__submit">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="lat" value={draft?.lat ?? 0} />
          <input type="hidden" name="lon" value={draft?.lon ?? 0} />
          <button className="wr-button wr-button--wide" type="submit" disabled={resolution || pin.submitted}>
            {pin.submitted ? "Fahne gesetzt" : "Fahne setzen"}
          </button>
        </form>
      </div>

      <p className="wr-hint" role="status">
        {resolution
          ? "Deine Fahne ist gesetzt. Die Wahrheit und alle Fahnen laufen am TV."
          : pin.submitted
            ? `${pin.submittedCount} von ${pin.totalPlayers} Fahnen gesetzt. Warte auf die anderen.`
            : "Ziehen setzt die Fahne, Doppeltipp zoomt. Einmal gesetzt, bleibt sie."}
      </p>

      {isHost && resolution ? (
        <form action={pinNextAction}>
          <input type="hidden" name="code" value={code} />
          <button className="wr-button wr-button--wide" type="submit" disabled={!pin.canAdvance}>
            {pin.canAdvance ? "Nächster Ort" : "Auflösung läuft …"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
