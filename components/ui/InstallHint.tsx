"use client";

import { useEffect, useState } from "react";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { usePathname } from "next/navigation";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Ruhiger Installationshinweis: erscheint nur, wenn der Browser die App
 * installieren kann (oder auf iOS mit der Teilen-Anleitung) und nie auf dem TV.
 */
export default function InstallHint({ inline = false }: { inline?: boolean } = {}) {
  const pathname = usePathname();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    try {
      if (window.localStorage.getItem("hb-install-dismissed") === "1") return;
    } catch {
      // Ohne Speicher bleibt der Hinweis einfach ausblendbar.
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) return;

    // 3D-Brett: Der Hinweis darf die Bühne nicht verdecken. Er kommt erst
    // nach der ersten Berührung.
    const onBrett3d = () => {
      if (typeof window === "undefined") return false;
      return new URLSearchParams(window.location.search).get("ansicht") === "3d";
    };

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      if (onBrett3d()) return;
      setVisible(true);
    };

    const firstTouch = () => {
      window.removeEventListener("pointerdown", firstTouch);
    };
    window.addEventListener("pointerdown", firstTouch);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", () => setVisible(false));

    if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
      setIos(true);
      if (!onBrett3d()) setVisible(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("pointerdown", firstTouch);
    };
  }, []);

  // Auf dem Figuren-Editor würde der Hinweis die Vorschau und die letzte
  // Knopfreihe verdecken – dort ist er bewusst aus.
  if (pathname?.startsWith("/tv") || pathname?.startsWith("/figur") || !visible) return null;

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    setDeferred(null);
  };

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem("hb-install-dismissed", "1");
    } catch {
      // ignorieren
    }
  };

  return (
    <aside
      className={inline ? "install install--inline" : "install"}
      aria-label="HausBoard installieren"
    >
      <div className="install__text">
        <p className="install__title">HausBoard aufs Handy</p>
        {ios ? (
          <p className="install__meta">
            <Icon name="share" size={18} /> Teilen antippen <Icon name="chevron-right" size={16} /> „Zum Home-Bildschirm". Danach startet HausBoard wie eine App.
          </p>
        ) : (
          <p className="install__meta">
            Als App ablegen: schneller erreichbar, ohne Browserleiste.
          </p>
        )}
      </div>
      {!ios && deferred ? (
        <PrimaerKnopf type="button" onClick={install}>
          Installieren
        </PrimaerKnopf>
      ) : null}
      <SekundaerKnopf type="button" onClick={dismiss}>
        {inline ? "Ausblenden" : "Später"}
      </SekundaerKnopf>
    </aside>
  );
}
