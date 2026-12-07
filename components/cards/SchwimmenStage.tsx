"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { SchwimmenView } from "@/lib/cards/schwimmen";
import SchwimmenFlat from "./SchwimmenFlat";

/** Die 3D-Szene kommt als eigenes Paket und nur im Browser. */
const SchwimmenScene = dynamic(() => import("./SchwimmenScene"), {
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

/** Ohne WebGL oder bei reduzierter Bewegung bleibt der Tisch flach und ruhig. */
export default function SchwimmenStage({ view, dim }: { view: SchwimmenView; dim: boolean }) {
  const [mode, setMode] = useState<"pending" | "3d" | "flat">("pending");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMode(reduced || !webglAvailable() ? "flat" : "3d");
  }, []);

  if (mode === "flat") return <SchwimmenFlat view={view} />;
  if (mode === "pending") return <div className="cardtable-placeholder" aria-hidden />;
  return <SchwimmenScene view={view} dim={dim} />;
}
