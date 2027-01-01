"use client";

import { Icon, PrimaerKnopf, SekundaerKnopf, Symbolknopf } from "@/components/ui/hb";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import DishArt from "./DishArt";
import { lookForCard, type PackCardView } from "@/lib/packs/cards";
import { PACK_TIER_BY_ID } from "@/lib/packs/tiers";
import {
  addPackCardIngredientsAction,
  replaceWeekCardAction,
  type PackActionState,
} from "@/lib/packs/actions";

const TIER_WORD = {
  bronze: "Bronze",
  silber: "Silber",
  gold: "Gold",
  prisma: "Prisma",
} as const;

/**
 * Inspektor: großes Blatt von unten. Teller groß, alle Zutaten mit Mengen,
 * Zeit, Portionen und die zwei Aktionen. Schließen per ×, Escape, Tippen
 * daneben oder Wischen nach unten.
 */
export default function DishSheet({
  card,
  availability,
  plain = false,
  onClose,
}: {
  card: PackCardView;
  /** Kochbuch: kann ich kochen, oder was fehlt. */
  availability?: { canCook: boolean; missing: string[] };
  /** Kochbuch: kein Seltenheitsband, keine Seriennummer. */
  plain?: boolean;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  // W9 P3: Tabulator bleibt im Blatt.
  useFokusFalle(panelRef, true);
  const drag = useRef<{ id: number; y: number } | null>(null);
  const [addState, addAction, addPending] = useActionState<PackActionState | null, FormData>(
    addPackCardIngredientsAction,
    null,
  );
  const [replaceState, replaceAction, replacePending] = useActionState<
    PackActionState | null,
    FormData
  >(replaceWeekCardAction, null);
  const look = lookForCard(card);
  const tier = PACK_TIER_BY_ID[card.tier];
  // Das Blatt hängt am Body, sonst liegen Leiste und Seitenknopf darüber.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, onClose]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { id: event.pointerId, y: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ohne Capture folgt das Blatt trotzdem.
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId || !panelRef.current) return;
    const dy = Math.max(0, event.clientY - current.y);
    panelRef.current.style.transform = `translateY(${dy}px)`;
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    const dy = Math.max(0, event.clientY - current.y);
    if (panelRef.current) panelRef.current.style.transform = "";
    if (dy > 80) onClose();
  };

  if (!mounted) return null;

  return createPortal(
    <div className="dishsheet" role="presentation" onClick={onClose}>
      <div
        ref={panelRef}
        className="dishsheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dishsheet-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="dishsheet__grab"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-hidden
        >
          <span />
        </div>

        <header className="dishsheet__head">
          <div>
            <p className="dishsheet__kicker">{card.category}</p>
            <h2 id="dishsheet-title" className="dishsheet__name">
              {card.name}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="hb-iconbtn dishsheet__close"
            onClick={onClose}
            aria-label="Schließen"
          >
            <Icon name="close" size={22} />
          </button>
        </header>

        <div className="dishsheet__art">
          <DishArt look={look} title={card.name} />
        </div>

        <div className="dishsheet__meta">
          {plain ? null : (
            <>
              <span className={`dishsheet__tier dishsheet__tier--${card.tier}`}>
                {tier.mark} · {TIER_WORD[card.tier]}
              </span>
              <span>{card.isNew ? "Neu" : "Duplikat"}</span>
            </>
          )}
          {card.timeMinutes !== null ? <span>{card.timeMinutes} Min.</span> : null}
          <span>{card.portions} Portionen</span>
        </div>
        {plain ? null : (
          <div className="dishsheet__rarity" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </div>
        )}

        {availability ? (
          <p className={`dishsheet__avail${availability.canCook ? " is-ok" : ""}`}>
            {availability.canCook
              ? "Kann ich kochen"
              : `Es fehlt: ${availability.missing.join(", ")}`}
          </p>
        ) : null}

        <section className="dishsheet__section">
          <h3>Zutaten</h3>
          <ul className="dishsheet__ingredients">
            {card.ingredients.map((ingredient, index) => (
              <li key={`${ingredient.name}-${index}`}>
                <span>{ingredient.name}</span>
                <b>{ingredient.quantity ?? "nach Gefühl"}</b>
              </li>
            ))}
          </ul>
        </section>

        <div className="dishsheet__actions">
          <form action={addAction}>
            <input type="hidden" name="recipeId" value={card.recipeId} />
            <PrimaerKnopf type="submit" disabled={addPending}>
              <Icon name="list" size={18} />
              {addPending ? "Wird eingetragen" : "Zutaten in den Einkauf"}
            </PrimaerKnopf>
          </form>
          <form action={replaceAction}>
            <input type="hidden" name="recipeId" value={card.recipeId} />
            <SekundaerKnopf type="submit" disabled={replacePending}>
              <Icon name="refresh" size={18} />
              {replacePending ? "Wird ersetzt" : "Als Wochengericht ersetzen"}
            </SekundaerKnopf>
          </form>
        </div>

        {addState ? (
          <p className={`dishsheet__msg${addState.ok ? " is-ok" : " is-bad"}`}>
            {addState.message}
          </p>
        ) : null}
        {replaceState ? (
          <p className={`dishsheet__msg${replaceState.ok ? " is-ok" : " is-bad"}`}>
            {replaceState.message}
          </p>
        ) : null}

        {plain ? null : <p className="dishsheet__serial">{card.serial}</p>}
      </div>
    </div>,
    document.body,
  );
}
