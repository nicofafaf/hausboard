"use client";

import Link from "next/link";
import { useState } from "react";
import { buyWeekPackAction } from "@/lib/wochenpack/actions";
import type { BoxDefinition, BoxId } from "@/lib/wochenpack/stages";
import BoxBars from "./BoxBars";

export interface ShelfBox {
  box: BoxDefinition;
  open: boolean;
  active: boolean;
  full: boolean;
  locked: boolean;
  revealed: number;
}

export default function KistenRegal({
  boxes,
  balance,
  preview,
  weekFull = false,
}: {
  boxes: ShelfBox[];
  balance: number;
  preview: string | null;
  weekFull?: boolean;
}) {
  const [confirm, setConfirm] = useState<BoxId | null>(null);
  const chosen = boxes.find((entry) => entry.box.id === confirm) ?? null;
  const replaces = Boolean(chosen && (chosen.full || weekFull));

  return (
    <section className="essshelf" aria-label="Drei Kisten">
      <div className="essshelf__head">
        <h2 className="essshelf__title">Kistenregal</h2>
        <p className="essshelf__balance">
          <strong>{balance}</strong> Taler im Haushalt
        </p>
      </div>
      <div className="essshelf__grid">
        {boxes.map((entry) => {
          const { box } = entry;
          const label = box.price === 0 ? "Gratis" : `${box.price} Taler`;
          const state = entry.locked
            ? "Woche festgelegt"
            : entry.full
              ? "Woche voll"
              : entry.open
                ? `${entry.revealed} von 7 Zügen`
                : "Noch verschlossen";
          return (
            <article
              className={`essshelf__box${entry.active ? " is-active" : ""}${entry.open ? " is-open" : ""}`}
              key={box.id}
            >
              <div className="essshelf__boxtop">
                <p className="essshelf__kicker">{entry.active ? "Diese Woche aktiv" : label}</p>
                <h3 className="essshelf__name">{box.label}</h3>
                <p className="essshelf__target">{box.target}</p>
              </div>
              <BoxBars boxId={box.id} />
              <div className="essshelf__foot">
                <span className="essshelf__state">{state}</span>
                {box.id === "alltag" || entry.open ? (
                  <Link className="essshelf__open" href={`/essen/kisten/${box.id}`}>
                    {entry.open ? "Ansehen" : "Öffnen"}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="essshelf__open"
                    disabled={balance < box.price}
                    onClick={() => setConfirm(box.id)}
                  >
                    {balance < box.price ? "Zu wenig Taler" : `Für ${box.price} Taler öffnen`}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {chosen ? (
        <div className="essmodal" role="dialog" aria-modal="true" aria-labelledby="essmodal-title">
          <div className="essmodal__panel">
            <p className="essmodal__kicker">{chosen.box.label}</p>
            <h2 className="essmodal__title" id="essmodal-title">
              {replaces ? "Kiste öffnen und Gericht ersetzen?" : "Kiste öffnen?"}
            </h2>
            <p className="essmodal__text">
              {replaces
                ? `Die Woche ist voll. Das erste Gericht fällt heraus${preview ? `: ${preview}.` : "."} Danach ziehst du sieben neue Gerichte.`
                : `Sieben Züge für ${chosen.box.price} Taler. Die Taler werden sofort abgebucht.`}
            </p>
            <p className="essmodal__price">
              {chosen.box.price} Taler · danach {balance - chosen.box.price} Taler
            </p>
            <div className="essmodal__actions">
              <button type="button" className="essmodal__quiet" onClick={() => setConfirm(null)}>
                Abbrechen
              </button>
              <form action={buyWeekPackAction}>
                <input type="hidden" name="boxId" value={chosen.box.id} />
                <button type="submit" className="essmodal__primary">
                  {replaces ? "Öffnen und ersetzen" : "Kiste öffnen"}
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
