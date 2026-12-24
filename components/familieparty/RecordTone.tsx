"use client";

import { useEffect } from "react";
import { spieleHausTon } from "@/lib/audio/toene";

/** Kurzer eigener Klang für „Neuer Rekord!“ aus dem HausBoard-Klang-Satz. */
export default function RecordTone({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) return;
    spieleHausTon("sieg");
  }, [active]);
  return null;
}
