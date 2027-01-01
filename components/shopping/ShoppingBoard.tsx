"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon, Leer } from "@/components/ui/hb";
import {
  clearDoneShoppingItemsAction,
  deleteShoppingItemAction,
  restoreShoppingItemAction,
  toggleShoppingItemAction,
} from "@/lib/haushalt/shoppingActions";
import {
  groupShoppingItems,
  shoppingProgressLabel,
  type ShoppingItemView,
} from "@/lib/haushalt/shopping";
import { mitWerten } from "@/lib/i18n/sprache";
import { kategorieName } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";

/** W7 P2: Texte der Einkaufsliste in der gewählten Sprache (Vorgabe Deutsch). */
export interface BoardTexte {
  ariaListe: string;
  hinweis: string;
  allesErledigt: string;
  nochNichts: string;
  allesText: string;
  leerText: string;
  dringend: string;
  erledigt1: string;
  erledigtN: string;
  aufraeumen: string;
  geloescht: string;
  rueckgaengig: string;
  ariaErledigt: string;
  ariaOeffnen: string;
  zaehlerLeer: string;
  zaehler: string;
}

const BOARD_DE: BoardTexte = {
  ariaListe: "Einkaufsliste",
  hinweis: "Tippen hakt ab. Wischen löscht.",
  allesErledigt: "Alles erledigt.",
  nochNichts: "Noch nichts auf der Liste.",
  allesText: "Nichts mehr offen. Neue Dinge trägst du oben ein.",
  leerText: "Trag oben ein, was fehlt. Danach kannst du es hier abhaken.",
  dringend: "Dringend",
  erledigt1: "Erledigt · 1 Ding",
  erledigtN: "Erledigt · {n} Dinge",
  aufraeumen: "Aufräumen",
  geloescht: "{name} gelöscht",
  rueckgaengig: "Rückgängig",
  ariaErledigt: "{name} erledigt",
  ariaOeffnen: "{name} wieder öffnen",
  zaehlerLeer: "Liste leer",
  zaehler: "noch {b} von {t}",
};

function formData(id: string, extra: Record<string, string> = {}): FormData {
  const data = new FormData();
  data.set("id", id);
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
}

/** Eine Zeile: Tipp hakt ab, rechts wischt ab, links löscht. */
function ShoppingRow({
  item,
  onToggle,
  onDelete,
  flash = false,
  readOnly = false,
  texte = BOARD_DE,
}: {
  item: ShoppingItemView;
  onToggle: (item: ShoppingItemView) => void;
  onDelete: (item: ShoppingItemView) => void;
  flash?: boolean;
  readOnly?: boolean;
  texte?: BoardTexte;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const delta = useRef(0);
  const [dx, setDx] = useState(0);

  const move = (x: number, y: number) => {
    const from = start.current;
    if (!from) return;
    const moveX = x - from.x;
    const moveY = y - from.y;
    if (Math.abs(moveX) < Math.abs(moveY)) return;
    delta.current = Math.max(-120, Math.min(120, moveX));
    setDx(delta.current);
  };

  const end = () => {
    const value = delta.current;
    delta.current = 0;
    setDx(0);
    start.current = null;
    if (value > 56) onToggle(item);
    else if (value < -56) onDelete(item);
  };

  return (
    <li
      className={[
        "shopnow__row",
        item.done ? "is-done" : "",
        readOnly ? "is-readonly" : "",
        flash ? "is-flash" : "",
        dx > 40 ? "is-right" : "",
        dx < -40 ? "is-left" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={dx !== 0 ? { transform: `translateX(${dx}px)` } : undefined}
      onTouchStart={
        readOnly
          ? undefined
          : (event) => {
              const touch = event.touches[0];
              if (touch) start.current = { x: touch.clientX, y: touch.clientY };
            }
      }
      onTouchMove={
        readOnly
          ? undefined
          : (event) => {
              const touch = event.touches[0];
              if (touch) move(touch.clientX, touch.clientY);
            }
      }
      onTouchEnd={readOnly ? undefined : end}
      onPointerDown={
        readOnly
          ? undefined
          : (event) => {
              if (event.pointerType === "mouse") start.current = { x: event.clientX, y: event.clientY };
            }
      }
      onPointerMove={
        readOnly
          ? undefined
          : (event) => {
              if (event.pointerType === "mouse") move(event.clientX, event.clientY);
            }
      }
      onPointerUp={
        readOnly
          ? undefined
          : (event) => {
              if (event.pointerType === "mouse") end();
            }
      }
      onPointerCancel={readOnly ? undefined : end}
    >
      <button
        type="button"
        className="shopnow__main"
        aria-label={mitWerten(item.done ? texte.ariaOeffnen : texte.ariaErledigt, { name: item.name })}
        disabled={readOnly}
        onClick={() => onToggle(item)}
      >
        <span className="shopnow__check" aria-hidden>
          {item.done ? <Icon name="check" size={18} /> : null}
        </span>
        <span className="shopnow__text">
          <span className="shopnow__name">{item.name}</span>
          {item.quantity ? <span className="shopnow__qty">{item.quantity}</span> : null}
        </span>
        {item.priority && !item.done ? <span className="shopnow__urgent">{texte.dringend}</span> : null}
      </button>
    </li>
  );
}

/**
 * Liste mit optimistischem Abhaken. Änderungen anderer Geräte kommen über den
 * bestehenden SSE-Kanal, ohne Neuladen. Löschen bleibt kurz rückgängig.
 */
export default function ShoppingBoard({
  items,
  readOnly = false,
  counterLabel,
  flashMs = 900,
  hideHead = false,
  texte,
}: {
  items: ShoppingItemView[];
  readOnly?: boolean;
  counterLabel?: string;
  flashMs?: number;
  hideHead?: boolean;
  texte?: BoardTexte;
}) {
  const B = texte ?? BOARD_DE;
  const sprache = useSprache();
  const router = useRouter();
  const [local, setLocal] = useState(items);
  const [undo, setUndo] = useState<ShoppingItemView | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  useEffect(() => {
    setLocal(items);
  }, [items]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/events");
    } catch {
      return;
    }
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string };
        if (payload.type === "change") router.refresh();
      } catch {
        // Heartbeat ignorieren.
      }
    };
    return () => source?.close();
  }, [router]);

  const toggle = (item: ShoppingItemView) => {
    const done = !item.done;
    setLocal((current) =>
      current.map((entry) =>
        entry.id === item.id
          ? { ...entry, done, completedAt: done ? new Date().toISOString() : null }
          : entry,
      ),
    );
    if (done) {
      setFlash((current) => new Set(current).add(item.id));
      setTimeout(
        () =>
          setFlash((current) => {
            const next = new Set(current);
            next.delete(item.id);
            return next;
          }),
        flashMs,
      );
    }
    startTransition(async () => {
      await toggleShoppingItemAction(formData(item.id, { done: done ? "1" : "0" }));
      router.refresh();
    });
  };

  const remove = (item: ShoppingItemView) => {
    setLocal((current) => current.filter((entry) => entry.id !== item.id));
    setUndo(item);
    startTransition(async () => {
      await deleteShoppingItemAction(formData(item.id));
      router.refresh();
    });
  };

  const restore = () => {
    if (!undo) return;
    const item = undo;
    setLocal((current) => [...current, item]);
    setUndo(null);
    startTransition(async () => {
      await restoreShoppingItemAction(formData(item.id));
      router.refresh();
    });
  };

  const groups = groupShoppingItems(local);
  const flashing = [...flash]
    .map((id) => local.find((entry) => entry.id === id && entry.done))
    .filter((entry): entry is ShoppingItemView => Boolean(entry));

  return (
    <section className="shopnow" aria-label={B.ariaListe}>
      {hideHead ? null : (
        <div className="shopnow__head">
          <p className="shopnow__count">
            {counterLabel ??
              (texte
                ? groups.totalCount === 0
                  ? texte.zaehlerLeer
                  : mitWerten(texte.zaehler, { b: groups.openCount, t: groups.totalCount })
                : shoppingProgressLabel(groups.openCount, groups.totalCount))}
          </p>
          {readOnly ? null : <p className="shopnow__hint">{B.hinweis}</p>}
        </div>
      )}

      {groups.open.length === 0 ? (
        <Leer
          title={groups.doneCount > 0 ? B.allesErledigt : B.nochNichts}
          text={groups.doneCount > 0 ? B.allesText : B.leerText}
          symbol="list"
        />
      ) : (
        groups.open.map((group) => (
          <section key={group.category} className="shopnow__group">
            <h3 className="shopnow__category">{kategorieName(sprache, group.category)}</h3>
            <ul className="shopnow__items">
              {group.items.map((item) => (
                <ShoppingRow
                  key={item.id}
                  item={item}
                  onToggle={toggle}
                  onDelete={remove}
                  readOnly={readOnly}
                  texte={B}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {flashing.length > 0 ? (
        <ul className="shopnow__items shopnow__items--flash" aria-hidden>
          {flashing.map((item) => (
            <ShoppingRow
              key={`flash-${item.id}`}
              item={{ ...item, done: true }}
              onToggle={() => undefined}
              onDelete={() => undefined}
              flash
              texte={B}
            />
          ))}
        </ul>
      ) : null}

      {groups.doneCount > 0 ? (
        <details className="shopnow__done">
          <summary>
            {groups.doneCount === 1 ? B.erledigt1 : mitWerten(B.erledigtN, { n: groups.doneCount })}
          </summary>
          <ul className="shopnow__items">
            {groups.done.map((item) => (
              <ShoppingRow key={item.id} item={item} onToggle={toggle} onDelete={remove} texte={B} />
            ))}
          </ul>
          {readOnly ? null : (
            <button
              type="button"
              className="shopnow__clear"
              onClick={() => {
                setLocal((current) => current.filter((entry) => !entry.done));
                startTransition(async () => {
                  await clearDoneShoppingItemsAction();
                  router.refresh();
                });
              }}
            >
              {B.aufraeumen}
            </button>
          )}
        </details>
      ) : null}

      {undo ? (
        <div className="shopnow__undo" role="status">
          <span>{mitWerten(B.geloescht, { name: undo.name })}</span>
          <button type="button" onClick={restore}>
            {B.rueckgaengig}
          </button>
        </div>
      ) : null}
    </section>
  );
}
