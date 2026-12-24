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
}: {
  item: ShoppingItemView;
  onToggle: (item: ShoppingItemView) => void;
  onDelete: (item: ShoppingItemView) => void;
  flash?: boolean;
  readOnly?: boolean;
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
        aria-label={item.done ? `${item.name} wieder öffnen` : `${item.name} erledigt`}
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
        {item.priority && !item.done ? <span className="shopnow__urgent">Dringend</span> : null}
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
}: {
  items: ShoppingItemView[];
  readOnly?: boolean;
  counterLabel?: string;
  flashMs?: number;
  hideHead?: boolean;
}) {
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
    <section className="shopnow" aria-label="Einkaufsliste">
      {hideHead ? null : (
        <div className="shopnow__head">
          <p className="shopnow__count">
            {counterLabel ?? shoppingProgressLabel(groups.openCount, groups.totalCount)}
          </p>
          {readOnly ? null : <p className="shopnow__hint">Tippen hakt ab. Wischen löscht.</p>}
        </div>
      )}

      {groups.open.length === 0 ? (
        <Leer
          title={groups.doneCount > 0 ? "Alles erledigt." : "Noch nichts auf der Liste."}
          text={
            groups.doneCount > 0
              ? "Nichts mehr offen. Neue Dinge trägst du oben ein."
              : "Trag oben ein, was fehlt. Danach kannst du es hier abhaken."
          }
          symbol="list"
        />
      ) : (
        groups.open.map((group) => (
          <section key={group.category} className="shopnow__group">
            <h3 className="shopnow__category">{group.category}</h3>
            <ul className="shopnow__items">
              {group.items.map((item) => (
                <ShoppingRow
                  key={item.id}
                  item={item}
                  onToggle={toggle}
                  onDelete={remove}
                  readOnly={readOnly}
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
            />
          ))}
        </ul>
      ) : null}

      {groups.doneCount > 0 ? (
        <details className="shopnow__done">
          <summary>
            Erledigt · {groups.doneCount}
            {groups.doneCount === 1 ? " Ding" : " Dinge"}
          </summary>
          <ul className="shopnow__items">
            {groups.done.map((item) => (
              <ShoppingRow key={item.id} item={item} onToggle={toggle} onDelete={remove} />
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
              Aufräumen
            </button>
          )}
        </details>
      ) : null}

      {undo ? (
        <div className="shopnow__undo" role="status">
          <span>{undo.name} gelöscht</span>
          <button type="button" onClick={restore}>
            Rückgängig
          </button>
        </div>
      ) : null}
    </section>
  );
}
