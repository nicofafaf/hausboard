"use client";

import { Fehler, Icon, Karte, PrimaerKnopf } from "@/components/ui/hb";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGuestAction } from "@/lib/people/actions";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function endLabel(iso: string, en: boolean): string {
  return new Date(iso).toLocaleString(en ? "en-GB" : "de-DE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

/** Gast anlegen: ein Feld für den Namen, optional ein Foto, eine Dauer. */
export default function CreateGuestForm() {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [ends, setEnds] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = formRef.current;
    if (!form) return;
    startTransition(async () => {
      const result = await createGuestAction(new FormData(form));
      if (result.ok) {
        form.reset();
        setPhotoName("");
        setCode(result.code);
        setEnds(result.expiresAt);
        setError(null);
        setOpen(true);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Karte as="section" className="guest-create">
      <button
        type="button"
        className="guest-create__toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {s("Gast")}
      </button>

      {open ? (
        <div className="guest-create__body">
          <form ref={formRef} className="guest-create__form" onSubmit={submit}>
            <label className="person__field">
              <span>{s("Name")}</span>
              <input
                className="shop__input"
                name="name"
                required
                minLength={2}
                maxLength={40}
                autoComplete="off"
              />
            </label>
            <label className="person__field guest-create__file-field">
              <span>{s("Foto")}</span>
              <span className="guest-create__file-row">
                <span className="hb-btn hb-btn--secondary" aria-hidden><Icon name="plus" size={18} />{" "}
                  {s("Foto wählen")}
                </span>
                <span className="guest-create__file-name">
                  {photoName || s("Kein Foto")}
                </span>
              </span>
              <input
                className="guest-create__file"
                name="photo"
                type="file"
                accept="image/*"
                onChange={(event) => setPhotoName(event.target.files?.[0]?.name ?? "")}
              />
            </label>
            <label className="person__field">
              <span>{s("Dauer")}</span>
              <select className="shop__input" name="days" defaultValue="1">
                <option value="1">{s("1 Tag")}</option>
                <option value="3">{s("3 Tage")}</option>
                <option value="7">{s("1 Woche")}</option>
              </select>
            </label>
            <PrimaerKnopf type="submit" disabled={pending}>
              {s("Anlegen")}
            </PrimaerKnopf>
          </form>

          {code ? (
            <div className="guest-create__result" aria-live="polite">
              <p className="people__code" aria-label={s("Gast-Code")}>
                {code}
              </p>
              {ends ? <p className="panel__meta">{s("Zugang bis {x}", { x: endLabel(ends, sprache === "en") })}</p> : null}
            </div>
          ) : null}
          {error ? <Fehler title={s("Gast nicht angelegt.")} text={error} /> : null}
        </div>
      ) : null}
    </Karte>
  );
}
