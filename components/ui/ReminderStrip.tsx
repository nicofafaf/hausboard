"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, Karte } from "@/components/ui/hb";

/** Eine ruhige Zeile. Verschwindet, wenn dieses Gerät schon Push bekommt. */
export default function ReminderStrip({ text, href }: { text: string; href: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (!cancelled && subscription && Notification.permission === "granted") {
          setHidden(true);
        }
      } catch {
        // Ohne Dienst bleibt der Streifen stehen.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (hidden) return null;

  return (
    <Link className="reminderstrip hb-card" href={href}>
      <Icon name="bell" size={20} />
      <span>{text}</span>
    </Link>
  );
}
