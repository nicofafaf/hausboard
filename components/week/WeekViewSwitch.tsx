"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Ab 1000 px zeigt /woche die ruhige TV-Fläche; am Handy bleibt alles wie vorher. */
export default function WeekViewSwitch({
  normal,
  tv,
}: {
  normal: ReactNode;
  tv: ReactNode;
}) {
  const [tvMode, setTvMode] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1000px)");
    const update = () => setTvMode(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  return tvMode ? tv : normal;
}
