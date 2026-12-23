"use client";

import Link from "next/link";
import { useState } from "react";
import { buyWeekPackAction } from "@/lib/wochenpack/actions";
import type { BoxDefinition, BoxId } from "@/lib/wochenpack/stages";
import BoxBars from "./BoxBars";
import { Icon } from "@/components/ui/hb/Icon";

export interface ShelfBox {
  box: BoxDefinition;
  open: boolean;
  active: boolean;
  full: boolean;
  locked: boolean;
  revealed: number;
  draws: number;
}

export default function KistenRegal({
  boxes,
  balance,
  freeSlots,
  bare = false,
}: {
  boxes: ShelfBox[];
  balance: number;
  freeSlots: number;
  bare?: boolean;
}) {
  const [confirm, setConfirm] = useState<BoxId | null>(null);
  const chosen = boxes.find((entry) => entry.box.id === confirm) ?? null;

  return (
    <section className="essshelf" aria-label="Drei Kisten">
      <div className="essshelf__head" hidden={bare} style={bare ? { display: "none" } : undefined}>
        <h2 className="essshelf__title"><Icon name="chest" size={22} /> Kistenregal</h2>
        <p className="essshelf__balance">
          <strong>{balance}</strong> Taler im Haushalt
        </p>
      </div>
      <div className="essshelf__grid">
        {boxes.map((entry) => {
          const { box } = entry;
          const label = box.price === 0 ? "Gratis" : `${box.price} Taler`;
          const noSlot = !entry.open && freeSlots === 0;
          const state = entry.locked
            ? "Woche festgelegt"
            : entry.full
              ? "Woche voll"
              : entry.open
                ? `${entry.revealed} von ${entry.draws} Zügen`
                : noSlot
                  ? "Woche voll"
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
                {entry.open ? (
                  <Link className="essshelf__open" href={`/essen/kisten/${box.id}`}>
                    Ansehen
                  </Link>
                ) : box.id === "alltag" ? (
                  noSlot ? (
                    <button type="button" className="essshelf__open" disabled>
                      Woche voll
                    </button>
                  ) : (
                    <Link className="essshelf__open" href={`/essen/kisten/${box.id}`}>
                      Öffnen
                    </Link>
                  )
                ) : (
                  <button
                    type="button"
                    className="essshelf__open"
                    disabled={noSlot || balance < box.price}
                    onClick={() => setConfirm(box.id)}
                  >
                    {noSlot
                      ? "Woche voll"
                      : balance < box.price
                        ? "Zu wenig Taler"
                        : `Für ${box.price} Taler öffnen`}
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
              Kiste vorbereiten?
            </h2>
            <p className="essmodal__text">
              Im nächsten Schritt wählst du Zeit und Reste. Danach zieht die Kiste{" "}
              {chosen.draws} {chosen.draws === 1 ? "Gericht" : "Gerichte"}.
            </p>
            <p className="essmodal__price">
              {chosen.box.price === 0
                ? `Gratis · ${chosen.draws} Züge`
                : `${chosen.box.price} Taler · ${chosen.draws} Züge`}
            </p>
            <div className="essmodal__actions">
              <button type="button" className="essmodal__quiet" onClick={() => setConfirm(null)}>
                Abbrechen
              </button>
              <form action={buyWeekPackAction}>
                <input type="hidden" name="boxId" value={chosen.box.id} />
                <button type="submit" className="essmodal__primary">
                  Weiter
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
