"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createGuestCodeAction,
  revokeGuestCodeAction,
  setPersonCodeAction,
} from "@/lib/authActions";

type Notice =
  | { tone: "ok"; text: string; code?: string; hint?: string }
  | { tone: "bad"; text: string };

/**
 * Code zeigen, ohne zu suchen: ein Knopf, dann steht die Zahl einmal da.
 * Gespeichert ist nur der Hash – nach dem Schließen ist der Code weg.
 */
export default function QuickCode({
  mode,
  personId,
  personName,
}: {
  mode: "guest" | "person";
  personId?: string;
  personName?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);
  const router = useRouter();

  const show = () => {
    startTransition(async () => {
      const result =
        mode === "guest" ? await createGuestCodeAction() : await setPersonCodeAction(personId ?? "");
      if (result.ok) {
        setNotice({
          tone: "ok",
          text: mode === "guest" ? "Neuer Gast-Code" : `Neuer Code für ${result.name}`,
          code: result.code,
          hint: result.hint,
        });
      } else {
        setNotice({ tone: "bad", text: result.error ?? "Das hat nicht geklappt." });
      }
      router.refresh();
    });
  };

  const revoke = () => {
    startTransition(async () => {
      await revokeGuestCodeAction();
      setNotice({ tone: "ok", text: "Gast-Code widerrufen. Laufende Gäste sind draußen." });
      router.refresh();
    });
  };

  return (
    <div className="stage-code">
      <div className="stage-code__actions">
        <button type="button" className="stage__cta" disabled={pending} onClick={show}>
          {mode === "guest" ? "Neuen Code zeigen" : `Code für ${personName ?? "Person"} zeigen`}
        </button>
        {mode === "guest" ? (
          <button type="button" className="stage-code__quiet" disabled={pending} onClick={revoke}>
            Widerrufen
          </button>
        ) : null}
      </div>
      {notice ? (
        <div
          className={notice.tone === "ok" ? "stage-code__notice" : "stage-code__notice is-bad"}
          role="status"
        >
          <p className="stage-code__text">{notice.text}</p>
          {notice.tone === "ok" && notice.code ? (
            <>
              <p className="stage-code__digits">{notice.code}</p>
              <p className="stage-code__hint">
                Nur jetzt sichtbar. Gespeichert ist ausschließlich der Hash.
                {notice.hint ? ` ${notice.hint}.` : ""}
              </p>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
