"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";

/**
 * Chips mit Vorschlägen aus den vorhandenen Zutaten. Die Chips liegen als
 * versteckte Felder im Personenformular; Speichern läuft über dessen Action.
 */
export default function FoodChipInput({
  personId,
  kind,
  label,
  initial,
  placeholder,
}: {
  personId: string;
  kind: "allergies" | "dislikes";
  label: string;
  initial: string[];
  placeholder: string;
}) {
  const sprache = useSprache();
  const en = sprache === "en";
  const [chips, setChips] = useState<string[]>(initial);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const inputId = useId();
  const listId = useId();
  const addedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/ingredients/suggest?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { names?: string[] };
        setSuggestions(
          (data.names ?? []).filter(
            (name) => !chips.some((chip) => chip.toLocaleLowerCase("de-DE") === name.toLocaleLowerCase("de-DE")),
          ),
        );
      } catch {
        // Abgebrochene Anfrage ist kein Fehler.
      }
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, chips]);

  const add = (value: string) => {
    const clean = value.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!clean) return;
    setChips((current) =>
      current.some((chip) => chip.toLocaleLowerCase("de-DE") === clean.toLocaleLowerCase("de-DE"))
        ? current
        : [...current, clean].slice(0, 12),
    );
    setQuery("");
    setSuggestions([]);
    window.setTimeout(() => addedRef.current?.scrollIntoView({ block: "nearest" }), 0);
  };

  return (
    <div className="foodchips" data-person={personId}>
      <span className="foodchips__label" id={`${inputId}-label`}>
        {label}
      </span>
      <div className="foodchips__chips" ref={addedRef}>
        {chips.length === 0 ? (
          <span className="foodchips__empty">{en ? "Nothing entered yet" : "Noch nichts eingetragen"}</span>
        ) : (
          chips.map((chip) => (
            <span key={chip} className={`foodchips__chip foodchips__chip--${kind}`}>
              {chip}
              <button
                type="button"
                aria-label={en ? `Remove ${chip}` : `${chip} entfernen`}
                onClick={() => setChips((current) => current.filter((entry) => entry !== chip))}
              >
                <Icon name="close" size={14} />
              </button>
              <input type="hidden" name={kind} value={chip} />
            </span>
          ))
        )}
      </div>
      <div className="foodchips__entry">
        <input
          id={inputId}
          type="text"
          value={query}
          data-autosave="off"
          placeholder={placeholder}
          aria-labelledby={`${inputId}-label`}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          maxLength={40}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add(query);
            }
            if (event.key === "Escape") {
              setSuggestions([]);
            }
          }}
        />
        <SekundaerKnopf type="button" onClick={() => add(query)}>
          <Icon name="plus" size={18} /> {en ? "Add" : "Hinzufügen"}
        </SekundaerKnopf>
      </div>
      {suggestions.length > 0 ? (
        <div className="foodchips__suggestions" id={listId} role="listbox" aria-label={en ? "Suggestions" : "Vorschläge"}>
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => add(name)}
            >
              + {name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
