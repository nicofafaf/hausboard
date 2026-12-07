"use client";

import { useEffect, useState } from "react";
import type { PartyHandView } from "@/lib/party/game";
import { STAR_PRICE } from "@/lib/party/board";
import { buyItemAction, buyStarAction, rollAction } from "@/lib/party/actions";

function secondsLeft(deadlineAt: number, now: number): number {
  if (!deadlineAt) return 0;
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

/** Das Handy: würfeln, kaufen, zuschauen – ein großer Knopf, alles mit Text. */
export default function PartyHand({ code, initial }: { code: string; initial: PartyHandView }) {
  const [hand, setHand] = useState<PartyHandView>(initial);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let closed = false;
    const load = async () => {
      try {
        const response = await fetch(`/party/api/${code}/state?view=hand`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PartyHandView;
        if (!closed && data?.playerId) setHand(data);
      } catch {
        // Netz weg – der nächste Takt versucht es wieder.
      }
    };
    const poll = window.setInterval(load, 2000);
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    void load();
    return () => {
      closed = true;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [code]);

  const left = secondsLeft(hand.deadlineAt, now);
  const announcement = hand.phase !== "spiel"
    ? hand.phase === "abend"
      ? "Der Abend ist gespielt."
      : "Die Partie startet gleich."
    : hand.isTurn
      ? `Du bist dran. ${left} Sekunden, dann würfelt der Server für dich.`
      : "Warte auf die anderen.";

  return (
    <section className="partyhand" aria-label="Dein Zug">
      <header className="hand__head">
        <div>
          <p className="hand__eyebrow">Partymodus · Partie {code}</p>
          <h1 className="hand__title">{hand.name}</h1>
        </div>
        <p className={hand.isTurn ? "hand__turn is-active" : "hand__turn"}>
          {hand.phase === "abend" ? "Abend vorbei" : hand.isTurn ? "Du bist dran" : "Warte"}
        </p>
      </header>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>

      <p className="partyhand__stats">
        <span>
          <strong>{hand.coins}</strong> Münzen
        </span>
        <span>
          <strong>{hand.position + 1}</strong> von 44 Feldern
        </span>
        <span>
          <strong>{hand.items.length}</strong> von 2 Gegenständen
        </span>
        {hand.starOwner === hand.playerId ? <span>Stern ★</span> : null}
      </p>

      <div className="partyhand__dice">
        {hand.isTurn ? (left > 0 ? left : "0") : "–"}
        <small>{hand.isTurn ? "Sekunden bis zum Autowurf" : "nicht dein Zug"}</small>
      </div>

      <form action={rollAction}>
        <input type="hidden" name="code" value={code} />
        <button type="submit" className="partybtn" disabled={!hand.canRoll}>
          Würfeln
          <small>1 bis 10</small>
        </button>
      </form>

      {hand.shopTile && hand.phase === "spiel" ? (
        <div className="party-panel">
          <p className="party-panel__title">Shop</p>
          <div className="partyshop">
            {hand.shop.map((item) => (
              <form key={item.id} action={buyItemAction} className="partyshop__row">
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="item" value={item.id} />
                <span>
                  {item.name}
                  <small>
                    {item.text} · {item.price} Münzen
                  </small>
                </span>
                <button type="submit" disabled={!hand.canBuy || hand.coins < item.price}>
                  Kaufen
                </button>
              </form>
            ))}
          </div>
        </div>
      ) : null}

      {hand.starTile && hand.phase === "spiel" ? (
        <form action={buyStarAction}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="partybtn partybtn--quiet" disabled={!hand.canBuyStar}>
            Stern kaufen
            <small>{STAR_PRICE} Münzen · wandert zu dir</small>
          </button>
        </form>
      ) : null}

      {hand.items.length > 0 ? (
        <p className="hand__hint">
          Dabei: {hand.items.join(", ")}. Mehr als zwei Gegenstände gehen nicht.
        </p>
      ) : null}

      <p className="hand__hint">
        Feld betreten, Effekt einmal auslösen, dann ist die nächste Person dran. Wer nicht würfelt,
        wird nach 45 Sekunden vom Server gewürfelt.
      </p>
    </section>
  );
}
