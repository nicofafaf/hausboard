"use client";

import { spieleHausTon } from "@/lib/audio/toene";
import { useEffect, useRef, useState } from "react";
import { Erfolg, Icon, Karte, Leer, PrimaerKnopf } from "@/components/ui/hb";
import { pinSetAction } from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import type { LatLon } from "@/lib/welt/wo-liegt-was/logic";
import { useRoom } from "../spiele/useRoom";
import PinRoomMap, { type MapPin } from "./PinRoomMap";
import "./woliegtwas-room.css";
import { placeAvifSet } from "@/lib/bild/place";

function useLeft(endsAt: number | null): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (endsAt === null) {
      setLeft(0);
      return;
    }
    const update = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  return left;
}

export default function WoLiegtWasTv({
  code,
  initial,
}: {
  code: string;
  initial: PublicRoom;
}) {
  const room = useRoom(code, "tv", initial);
  const pin = room.woliegtwas;
  const [draft, setDraft] = useState<LatLon>({ lat: 0, lon: 0 });
  const [zoom, setZoom] = useState(1);
  const lockedUntil = useRef(0);
  const lastIndex = useRef(-1);
  const formRef = useRef<HTMLFormElement>(null);
  const left = useLeft(pin?.endsAt ?? pin?.revealEndsAt ?? null);
  const resolution = pin?.phase === "aufloesung";

  useEffect(() => {
    if (!pin || lastIndex.current === pin.index) return;
    lastIndex.current = pin.index;
    setDraft({ lat: 0, lon: 0 });
    setZoom(pin.zoomStart ?? 1);
  }, [pin]);

  useEffect(() => {
    if (!pin || resolution) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step = 180 / (14 * Math.max(1, zoom));
        setDraft((current) => ({
          lat: Math.max(-90, Math.min(90, current.lat + (event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0))),
          lon: Math.max(-180, Math.min(180, current.lon + (event.key === "ArrowRight" ? step * 2 : event.key === "ArrowLeft" ? -step * 2 : 0))),
        }));
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        changeZoom(1);
      } else if (event.key === "-") {
        event.preventDefault();
        changeZoom(-1);
      } else if (event.key === "Escape") {
        event.preventDefault();
        setDraft({ lat: 0, lon: 0 });
      } else if (event.key === "Enter") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pin, resolution, zoom]);

  useEffect(() => {
    if (!pin || pin.phase !== "frage" || left > 3 || left <= 0) return;
    spieleHausTon("ticken");
  }, [left, pin]);

  if (!pin) return null;

  function changeZoom(delta: number) {
    const now = Date.now();
    if (now < lockedUntil.current) return;
    const next = Math.max(1, Math.min(4, zoom + Math.sign(delta)));
    if (next === zoom) return;
    lockedUntil.current = now + 600;
    setZoom(next);
  }

  const answer = pin.answer;
  const place = answer?.place ?? null;
  const hasPhoto = resolution ? Boolean(place?.answerImage) : Boolean(pin.questionImage);
  const answerPins: MapPin[] = answer
    ? answer.rows.map((row) => ({
        id: row.playerId,
        name: row.name,
        lat: row.pin.lat,
        lon: row.pin.lon,
        gold: row.goldPaid,
      }))
    : [];

  return (
    <div className="wr-tv">
      <header className="wr-tv__head">
        <div>
          <p className="wr-tv__kicker"><Icon name="globe" size={28} variant="filled" /> Wo liegt was? · Raum {room.code}</p>
          <h1>{resolution ? place?.name ?? "Auflösung" : "Wo liegt dieser Ort?"}</h1>
        </div>
        <p className="wr-tv__progress">
          Ort {pin.index + 1} von {pin.total}
        </p>
      </header>

      <div className="wr-tv__timer" aria-live="polite">
        <span style={{ width: `${Math.max(0, Math.min(100, (left / (resolution ? 5 : 25)) * 100))}%` }} />
        <strong>{resolution ? "Auflösung" : `${left} Sekunden`}</strong>
      </div>

      <div className="wr-tv__body">
        <figure className="wr-tv__photo">
          {hasPhoto ? (
            <picture>
              {placeAvifSet((resolution ? place?.answerImage : pin.questionImage) ?? "") ? (
                <source
                  type="image/avif"
                  srcSet={placeAvifSet((resolution ? place?.answerImage : pin.questionImage) ?? "")}
                  sizes="60vw"
                />
              ) : null}
              <img
                src={resolution ? place?.answerImage : pin.questionImage}
                alt={resolution ? `${place?.name ?? ""}: ${place?.altText ?? ""}` : pin.altText ?? "Gesuchter Ort"}
                width={1200}
                height={900}
                loading="eager"
                decoding="async"
              />
            </picture>
          ) : (
            <Leer
              title="Foto folgt"
              text="Für diesen Ort liegt noch kein geprüftes Bild vor."
              symbol="globe"
            />
          )}
          <figcaption>
            {hasPhoto
              ? resolution
                ? place?.name
                : "Ausschnitt aus dem gesuchten Ort."
              : "Foto folgt · kein geprüftes Bild, keine Behauptung."}
          </figcaption>
        </figure>
        <PinRoomMap
          pins={resolution ? answerPins : draft ? [{ id: "tv", name: "Dein Entwurf", lat: draft.lat, lon: draft.lon, mine: true }] : []}
          draft={resolution ? null : draft}
          zoom={zoom}
          truth={resolution && place ? { lat: place.lat, lon: place.lon } : null}
          onPin={resolution ? undefined : setDraft}
          onZoom={changeZoom}
          disabled={resolution}
          resolution={resolution}
          label="Vektorkarte"
        />
      </div>

      {!resolution ? (
        <div className="wr-tv__footer">
          <form ref={formRef} action={pinSetAction} className="wr-tv__submit">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="lat" value={draft.lat} />
            <input type="hidden" name="lon" value={draft.lon} />
            <PrimaerKnopf type="submit" className="wr-button">
              Fahne setzen
            </PrimaerKnopf>
          </form>
          <p className="wr-hint">
            Pfeiltasten bewegen · +/− zoomt · Enter setzt · Escape verwirft.{" "}
            {pin.submittedCount} von {pin.totalPlayers} Fahnen gesetzt.
          </p>
        </div>
      ) : (
        <Karte as="section" className="wr-tv__result" aria-live="assertive">
          {answer?.goldNames.length ? (
            <Erfolg
              title="Goldring! +2 Taler"
              text={answer.goldNames.join(", ")}
              symbol="trophy"
            />
          ) : null}
          <p>{place?.resolution}</p>
          <ul className="wr-tv__rows">
            {answer?.rows.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.distanceKm < 1 ? `${Math.round(row.distanceKm * 1000)} m` : `${row.distanceKm.toFixed(1)} km`}</strong>
                <em>
                  {row.points} P{row.goldPaid ? " · Gold +2" : row.gold ? " · Gold" : ""}
                </em>
              </li>
            ))}
          </ul>
          <p className="wr-hint">Die Gastgeber-Person schaltet nach den fünf Sekunden weiter.</p>
          {place?.credit ? (
            <p className="wr-credit">
              Bild: {place.credit.author} · {place.credit.license} ·{" "}
              <a href={place.credit.url} target="_blank" rel="noreferrer">
                {place.credit.source}
              </a>
            </p>
          ) : (
            <p className="wr-credit">Noch kein Bildnachweis. Foto folgt.</p>
          )}
        </Karte>
      )}
    </div>
  );
}
