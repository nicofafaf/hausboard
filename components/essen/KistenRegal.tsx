"use client";

import { useState } from "react";
import { buyWeekPackAction } from "@/lib/wochenpack/actions";
import { Dialog, Icon, Karte, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import type { BoxDefinition, BoxId } from "@/lib/wochenpack/stages";
import BoxBars from "./BoxBars";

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
        <Zahlenanzeige value={balance} label="Taler im Haushalt" unit="Taler" className="essshelf__balance" />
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
            <Karte
              as="article"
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
                  <SekundaerKnopf href={`/essen/kisten/${box.id}`}>
                    <Icon name="chevron-right" size={18} /> Ansehen
                  </SekundaerKnopf>
                ) : box.id === "alltag" ? (
                  noSlot ? (
                    <SekundaerKnopf type="button" disabled>
                      Woche voll
                    </SekundaerKnopf>
                  ) : (
                    <PrimaerKnopf href={`/essen/kisten/${box.id}`}>
                      <Icon name="box" size={18} /> Öffnen
                    </PrimaerKnopf>
                  )
                ) : (
                  <PrimaerKnopf
                    type="button"
                    disabled={noSlot || balance < box.price}
                    onClick={() => setConfirm(box.id)}
                  >
                    <Icon name="chest" size={18} />
                    {noSlot
                      ? "Woche voll"
                      : balance < box.price
                        ? "Zu wenig Taler"
                        : `Für ${box.price} Taler öffnen`}
                  </PrimaerKnopf>
                )}
              </div>
            </Karte>
          );
        })}
      </div>

      {chosen ? (
        <Dialog
          title="Kiste vorbereiten?"
          overlay
          onClose={() => setConfirm(null)}
          actions={
            <>
              <SekundaerKnopf type="button" onClick={() => setConfirm(null)}>
                Abbrechen
              </SekundaerKnopf>
              <form action={buyWeekPackAction}>
                <input type="hidden" name="boxId" value={chosen.box.id} />
                <PrimaerKnopf type="submit">
                  <Icon name="check" size={18} /> Weiter
                </PrimaerKnopf>
              </form>
            </>
          }
        >
          <p className="essmodal__kicker">{chosen.box.label}</p>
          <p className="essmodal__text">
            Im nächsten Schritt wählst du Zeit und Reste. Danach zieht die Kiste{" "}
            {chosen.draws} {chosen.draws === 1 ? "Gericht" : "Gerichte"}.
          </p>
          <p className="essmodal__price">
            <Icon name="coin" size={18} />{" "}
            {chosen.box.price === 0
              ? `Gratis · ${chosen.draws} Züge`
              : `${chosen.box.price} Taler · ${chosen.draws} Züge`}
          </p>
        </Dialog>
      ) : null}
    </section>
  );
}
