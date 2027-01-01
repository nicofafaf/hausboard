"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPersonAction } from "@/lib/authActions";
import { Fehler, Icon, Karte, PrimaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export default function CreatePersonForm() {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const [name, setName] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = () => {
    startTransition(async () => {
      const result = await createPersonAction(name);
      if (result.ok) {
        setName("");
        setCode(result.code);
        setError(null);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Karte as="section">
      <h2 className="panel__title"><Icon name="plus" size={20} /> {s("Person anlegen")}</h2>
      <div className="people__create">
        <input
          className="shop__input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={s("Name")}
          maxLength={40}
          autoComplete="off"
          aria-label={s("Name")}
        />
        <PrimaerKnopf type="button" disabled={pending || name.trim().length < 2} onClick={submit}>
          {s("Anlegen")}
        </PrimaerKnopf>
      </div>
      {code ? (
        <p className="people__code" aria-label={s("Neuer Code")}>
          {code}
        </p>
      ) : null}
      {error ? <Fehler title={s("Person nicht angelegt.")} text={error} /> : null}
    </Karte>
  );
}
