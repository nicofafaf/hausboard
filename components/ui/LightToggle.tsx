"use client";

import { useEffect, useState } from "react";

/** Schalter für das Licht-Detail; merkt sich die Wahl lokal, keine Datenbank. */
export default function LightToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(window.localStorage.getItem("hb-light") !== "off");
  }, []);

  const change = (next: boolean) => {
    setOn(next);
    window.localStorage.setItem("hb-light", next ? "on" : "off");
    document.documentElement.dataset.light = next ? "on" : "off";
  };

  return (
    <label className="light-toggle">
      <input
        type="checkbox"
        checked={on}
        onChange={(event) => change(event.target.checked)}
      />
      <span>Licht durchs Haus beim Öffnen zeigen</span>
    </label>
  );
}
