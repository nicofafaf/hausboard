"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { TableView } from "@/lib/cards/table";
import CardTableFlat from "./CardTableFlat";

/** Die 3D-Szene kommt als eigenes Paket und nur im Browser. */
const CardTable = dynamic(() => import("./CardTable"), {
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

/**
 * Ohne WebGL oder bei reduzierter Bewegung bleibt der Tisch eine ruhige
 * Fläche – kein weißer Kasten, keine Fehlermeldung.
 */
export default function CardTableStage({ view }: { view: TableView }) {
  const [mode, setMode] = useState<"pending" | "3d" | "flat">("pending");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMode(reduced || !webglAvailable() ? "flat" : "3d");
  }, []);

  if (mode === "flat") return <CardTableFlat view={view} />;
  if (mode === "pending") return <div className="cardtable-placeholder" aria-hidden />;
  return <CardTable view={view} />;
}
