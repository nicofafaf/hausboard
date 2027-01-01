"use client";

import { useEffect, useState } from "react";
import { useSprache } from "@/components/i18n/useSprache";

type PushState =
  | "loading"
  | "unconfigured"
  | "unsupported"
  | "ios"
  | "off"
  | "on"
  | "denied"
  | "error";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

/**
 * Schalter „Benachrichtigungen“ für genau dieses Gerät. Der Status zeigt
 * ruhig, ob das Gerät angemeldet ist; auf dem iPhone erklärt der Schalter,
 * dass Push erst nach „Zum Home-Bildschirm hinzufügen“ und Erlauben geht.
 */
export default function PushToggle({ publicKey }: { publicKey: string | null }) {
  const sprache = useSprache();
  const en = sprache === "en";
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const saveOnServer = async (subscription: PushSubscription): Promise<boolean> => {
    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });
    return response.ok;
  };

  useEffect(() => {
    if (!publicKey) {
      setState("unconfigured");
      return;
    }
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setState("unsupported");
      return;
    }
    if (isIosDevice() && !isStandalone()) {
      setState("ios");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (cancelled) return;
        if (Notification.permission === "denied") {
          setState("denied");
          return;
        }
        if (subscription) {
          // Beim Öffnen erneuern: so steht das Gerät auch nach einem
          // Server-Neustart wieder in der Abo-Liste dieser Person.
          const saved = await saveOnServer(subscription).catch(() => false);
          if (!cancelled) setState(saved ? "on" : "off");
        } else {
          setState("off");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const enable = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        setMessage(en ? "Without permission HausBoard cannot notify you." : "Ohne Erlaubnis kann HausBoard dich nicht benachrichtigen.");
        return;
      }

      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const saved = await saveOnServer(subscription);
      if (!saved) {
        await subscription.unsubscribe().catch(() => undefined);
        throw new Error(en ? "The device could not be registered." : "Das Gerät konnte nicht angemeldet werden.");
      }
      setState("on");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : en ? "That did not work." : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error(en ? "The subscription could not be removed." : "Das Abo konnte nicht entfernt werden.");
        await subscription.unsubscribe();
      }
      setState("off");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : en ? "That did not work." : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  };

  const switchable = state === "off" || state === "on";
  const line =
    state === "loading"
      ? en ? "Checking device" : "Gerät wird geprüft"
      : state === "unconfigured"
        ? en ? "Push is not set up on the server yet." : "Push ist auf dem Server noch nicht eingerichtet."
        : state === "unsupported"
          ? en ? "This browser cannot receive push messages." : "Dieser Browser kann keine Push-Nachrichten empfangen."
          : state === "ios"
            ? en
              ? "On iPhone push only works after adding HausBoard to the home screen: Share, Add to Home Screen, Add. Then open the app from the new icon and tap Allow."
              : "Auf dem iPhone geht Push erst, wenn du HausBoard zum Home-Bildschirm hinzufügst: Teilen, Zum Home-Bildschirm, Hinzufügen. Öffne die App dann über das neue Symbol und tippe auf Erlauben."
            : state === "denied"
              ? en ? "Notifications are blocked. Allow them in the browser settings and reload the page." : "Benachrichtigungen sind blockiert. Erlaube sie in den Browser-Einstellungen und lade die Seite neu."
              : state === "on"
                ? en ? "This device is registered." : "Dieses Gerät ist angemeldet."
                : state === "off"
                  ? en ? "This device is not registered." : "Dieses Gerät ist nicht angemeldet."
                  : en ? "The device could not be checked." : "Das Gerät konnte nicht geprüft werden.";

  return (
    <div className="push">
      <div className="push__status" aria-live="polite">
        <p className={`push__line${state === "on" ? " push__line--on" : ""}`} id="push-status">
          {line}
        </p>
        {message ? <p className="push__hint">{message}</p> : null}
      </div>

      {state !== "loading" ? (
        <button
          type="button"
          role="switch"
          aria-checked={state === "on"}
          aria-describedby="push-status"
          className={`push__switch${state === "on" ? " is-on" : ""}`}
          onClick={state === "on" ? disable : enable}
          disabled={!switchable || busy}
        >
          <span className="push__track" aria-hidden="true">
            <span className="push__thumb" />
          </span>
          <span className="push__switchlabel">{en ? "Notifications" : "Benachrichtigungen"}</span>
          <span className="push__switchstate">
            {busy ? (en ? "Checking" : "Wird geprüft") : state === "on" ? (en ? "On" : "An") : en ? "Off" : "Aus"}
          </span>
        </button>
      ) : null}

      <p className="panel__hint">{en ? "Applies to this device and your person." : "Gilt für dieses Gerät und deine Person."}</p>
    </div>
  );
}
