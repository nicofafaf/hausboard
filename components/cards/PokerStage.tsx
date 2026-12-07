"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { PokerView } from "@/lib/cards/poker";

const PokerScene = dynamic(() => import("./PokerScene"), {
  ssr: false,
  loading: () => <div className="cardtable-placeholder" aria-hidden />,
});

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Ohne WebGL oder bei reduzierter Bewegung bleibt der Tisch flach: nur Zahlen. */
export default function PokerStage({ view }: { view: PokerView }) {
  const [mode, setMode] = useState<"pending" | "3d" | "flat">("pending");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMode(reduced || !webglAvailable() ? "flat" : "3d");
  }, []);

  if (mode === "pending") return <div className="cardtable-placeholder" aria-hidden />;

  if (mode === "flat") {
    return (
      <div className="poker-flat">
        <p className="poker-flat__pot">Topf {view.pot}</p>
        <ul className="poker-flat__seats">
          {view.seats.map((seat) => (
            <li key={seat.id} className={seat.active ? "poker-flat__seat is-active" : "poker-flat__seat"}>
              <strong>{seat.name}</strong>
              <span>
                {seat.stack} Chips · Einsatz {seat.bet}
                {seat.folded ? " · gepasst" : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return <PokerScene view={view} />;
}
