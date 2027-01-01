"use client";

import { useState } from "react";
import { buyWeekPackAction } from "@/lib/wochenpack/actions";
import { Dialog, Icon, Karte, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import type { BoxDefinition, BoxId } from "@/lib/wochenpack/stages";
import BoxBars from "./BoxBars";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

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
  const s = sFuer(useSprache());
  const [confirm, setConfirm] = useState<BoxId | null>(null);
  const chosen = boxes.find((entry) => entry.box.id === confirm) ?? null;
  const boxLabel = (box: BoxDefinition) => s(box.label);
  const boxTarget = (box: BoxDefinition) => s(box.target);

  return (
    <section className="essshelf" aria-label={s("Drei Kisten")}>
      <div className="essshelf__head" hidden={bare} style={bare ? { display: "none" } : undefined}>
        <h2 className="essshelf__title"><Icon name="chest" size={22} /> {s("Kistenregal")}</h2>
        <Zahlenanzeige value={balance} label={s("Taler im Haushalt")} unit={s("Taler")} className="essshelf__balance" />
      </div>
      <div className="essshelf__grid">
        {boxes.map((entry) => {
          const { box } = entry;
          const label = box.price === 0 ? s("Gratis") : s("{n} Taler", { n: box.price });
          const noSlot = !entry.open && freeSlots === 0;
          const state = entry.locked
            ? s("Woche festgelegt")
            : entry.full
              ? s("Woche voll")
              : entry.open
                ? s("{a} von {b} Zügen", { a: entry.revealed, b: entry.draws })
                : noSlot
                  ? s("Woche voll")
                  : s("Noch verschlossen");
          return (
            <Karte
              as="article"
              className={`essshelf__box${entry.active ? " is-active" : ""}${entry.open ? " is-open" : ""}`}
              key={box.id}
            >
              <div className="essshelf__boxtop">
                <p className="essshelf__kicker">{entry.active ? s("Diese Woche aktiv") : label}</p>
                <h3 className="essshelf__name">{boxLabel(box)}</h3>
                <p className="essshelf__target">{boxTarget(box)}</p>
              </div>
              <BoxBars boxId={box.id} />
              <div className="essshelf__foot">
                <span className="essshelf__state">{state}</span>
                {entry.open ? (
                  <SekundaerKnopf href={`/essen/kisten/${box.id}`}>
                    <Icon name="chevron-right" size={18} /> {s("Ansehen")}
                  </SekundaerKnopf>
                ) : box.id === "alltag" ? (
                  noSlot ? (
                    <SekundaerKnopf type="button" disabled>
                      {s("Woche voll")}
                    </SekundaerKnopf>
                  ) : (
                    <PrimaerKnopf href={`/essen/kisten/${box.id}`}>
                      <Icon name="box" size={18} /> {s("Öffnen")}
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
                      ? s("Woche voll")
                      : balance < box.price
                        ? s("Zu wenig Taler")
                        : s("Für {n} Taler öffnen", { n: box.price })}
                  </PrimaerKnopf>
                )}
              </div>
            </Karte>
          );
        })}
      </div>

      {chosen ? (
        <Dialog
          title={s("Kiste vorbereiten?")}
          overlay
          onClose={() => setConfirm(null)}
          actions={
            <>
              <SekundaerKnopf type="button" onClick={() => setConfirm(null)}>
                {s("Abbrechen")}
              </SekundaerKnopf>
              <form action={buyWeekPackAction}>
                <input type="hidden" name="boxId" value={chosen.box.id} />
                <PrimaerKnopf type="submit">
                  <Icon name="check" size={18} /> {s("Weiter")}
                </PrimaerKnopf>
              </form>
            </>
          }
        >
          <p className="essmodal__kicker">{boxLabel(chosen.box)}</p>
          <p className="essmodal__text">
            {s("Im nächsten Schritt wählst du Zeit und Reste. Danach zieht die Kiste {n} {wort}.", {
              n: chosen.draws,
              wort: chosen.draws === 1 ? s("Gericht") : s("Gerichte"),
            })}
          </p>
          <p className="essmodal__price">
            <Icon name="coin" size={18} />{" "}
            {chosen.box.price === 0
              ? s("Gratis · {n} Züge", { n: chosen.draws })
              : s("{p} Taler · {n} Züge", { p: chosen.box.price, n: chosen.draws })}
          </p>
        </Dialog>
      ) : null}
    </section>
  );
}
