"use client";

import { Icon, Karte, PrimaerKnopf, SekundaerKnopf, Symbolknopf } from "@/components/ui/hb";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import "@/app/abend/abend.css";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type State = "loading" | "off" | "on" | "ios" | "denied" | "unsupported" | "error";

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
 * Der Streifen „Abends erinnern“ auf /abend. Er fragt die Erlaubnis an und
 * meldet genau dieses Gerät an. Auf dem iPhone geht Push nur, wenn die Seite
 * zum Startbildschirm gehört – dann erklärt der Streifen den Weg.
 */
export default function EveningReminderStrip({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  // W9 P3: Tabulator bleibt im Blatt.
  useFokusFalle(sheetRef, sheet);

  // W8 P4: sichtbarer Startfokus im Blatt „Zum Startbildschirm“.
  useEffect(() => {
    if (!sheet) return;
    const panel = sheetRef.current;
    if (!panel) return;
    const ziel =
      panel.querySelector<HTMLElement>("button:not([disabled]), a[href]") ?? panel;
    ziel.focus({ preventScroll: true });
  }, [sheet]);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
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
        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();
        if (cancelled) return;
        if (Notification.permission === "denied") setState("denied");
        else setState(subscription ? "on" : "off");
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const enable = async () => {
    setBusy(true);
    setHint(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        await subscription.unsubscribe().catch(() => undefined);
        throw new Error("Das Gerät konnte nicht angemeldet werden.");
      }
      setState("on");
    } catch (error) {
      setState("error");
      setHint(error instanceof Error ? error.message : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setHint(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe().catch(() => undefined);
      }
      setState("off");
    } catch {
      setHint("Das Abo konnte nicht entfernt werden.");
    } finally {
      setBusy(false);
    }
  };

  const line =
    state === "loading"
      ? "Gerät wird geprüft"
      : state === "on"
        ? "Erinnerung ist an. Ab 19:00."
        : state === "ios"
          ? "Auf dem iPhone zuerst zum Startbildschirm hinzufügen"
          : state === "denied"
            ? "Benachrichtigungen sind blockiert. Erlaube sie in den Browser-Einstellungen."
            : state === "unsupported"
              ? "Dieses Gerät kann keine Erinnerungen empfangen."
              : state === "error"
                ? "Das hat nicht geklappt. Versuche es erneut."
                : "Eine kurze Nachricht um 19:00, nur mit deinen offenen Aufgaben.";

  return (
    <Karte as="section" className="abend__remind" aria-label="Abends erinnern">
      <div className="abend__remindtext">
        <p className="abend__remindtitle">Abends erinnern</p>
        <p className="abend__remindline" aria-live="polite">
          {line}
        </p>
        {hint ? <p className="abend__remindhint">{hint}</p> : null}
      </div>

      {state === "on" ? (
        <SekundaerKnopf type="button" className="abend__remindbtn" onClick={disable} disabled={busy}>
          Aus
        </SekundaerKnopf>
      ) : null}
      {state === "off" ? (
        <PrimaerKnopf type="button" className="abend__remindbtn" onClick={enable} disabled={busy}>
          <Icon name="bell" size={18} /> {busy ? "Wird eingeschaltet" : "Einschalten"}
        </PrimaerKnopf>
      ) : null}
      {state === "ios" ? (
        <SekundaerKnopf type="button" className="abend__remindbtn" onClick={() => setSheet(true)}>
          <Icon name="info" size={18} /> So geht&apos;s
        </SekundaerKnopf>
      ) : null}

      {sheet
        ? createPortal(
            <div className="abend__sheet" role="dialog" aria-modal="true" aria-label="Zum Startbildschirm">
              <div ref={sheetRef} className="abend__sheetpanel" tabIndex={-1}>
                <div className="abend__sheethead">
                  <h2 className="abend__sheettitle">Zum Startbildschirm</h2>
                  <Symbolknopf
                    type="button"
                    symbol="close"
                    label="Schließen"
                    className="abend__sheetclose"
                    onClick={() => setSheet(false)}
                  />
                </div>
                <ol className="abend__steps">
                  <li>In Safari unten auf „Teilen“ tippen.</li>
                  <li>„Zum Startbildschirm“ wählen.</li>
                  <li>„Hinzufügen“ tippen.</li>
                  <li>HausBoard über das neue Symbol öffnen und hier einschalten.</li>
                </ol>
                <PrimaerKnopf type="button" className="abend__remindbtn" onClick={() => setSheet(false)}>
                  Verstanden
                </PrimaerKnopf>
              </div>
            </div>,
            document.body,
          )
        : null}
    </Karte>
  );
}
