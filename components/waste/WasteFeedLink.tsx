"use client";

import { Icon, SekundaerKnopf } from "@/components/ui/hb";

import { useEffect, useState } from "react";

/**
 * Abo-Adresse aus der echten Origin des Browsers. So stimmt der Link auch
 * hinter einem Proxy oder unter einem anderen Hostnamen als dem internen.
 */
export default function WasteFeedLink({ token }: { token: string }) {
  const path = `/api/muell/abo/${token}`;
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const url = origin ? `${origin}${path}` : path;

  return (
    <>
      <label className="shop__field" htmlFor="waste-feed-url">
        <span>Abo-Adresse</span>
        <input
          id="waste-feed-url"
          className="shop__input feed__url"
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <p className="waste-feed-hint">
        Antippen markiert den Link zum Kopieren. Google Kalender: „Weitere Kalender“ <Icon name="chevron-right" size={16} /> „Per URL
        hinzufügen“. Apple Kalender: „Abo“. Wer den Link hat, sieht die Abholtage – also nicht
        weitergeben.
      </p>
    </>
  );
}
