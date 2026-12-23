"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { planWeekPackDayAction } from "@/lib/wochenpack/actions";
import { Icon } from "@/components/ui/hb";

export interface BandDay {
  index: number;
  label: string;
  date: string;
  cardId: string | null;
  boxId: string | null;
  title: string | null;
  short: string | null;
  stage: string | null;
  color: string | null;
}

export default function EssenWeekBand({
  days,
  editable,
  note,
}: {
  days: BandDay[];
  editable: boolean;
  note?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dragSource = useRef<BandDay | null>(null);
  const touchStart = useRef<{ day: BandDay; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  function swap(from: BandDay, toIndex: number) {
    if (!from.cardId || from.index === toIndex) return;
    const target = days.find((entry) => entry.index === toIndex) ?? null;
    if (target?.cardId && (!from.boxId || target.boxId !== from.boxId)) {
      setNotice("Tauschen gilt innerhalb der Kiste.");
      setSelected(null);
      return;
    }
    const form = new FormData();
    form.set("cardId", from.cardId);
    form.set("dayIndex", String(toIndex));
    startTransition(async () => {
      try {
        await planWeekPackDayAction(form);
        setNotice(null);
      } catch {
        setNotice("Tauschen gilt innerhalb der Kiste.");
      }
      setSelected(null);
      router.refresh();
    });
  }

  function tap(day: BandDay) {
    if (!editable) return;
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (selected === null) {
      setNotice(null);
      setSelected(day.index);
      return;
    }
    if (selected === day.index) {
      setSelected(null);
      return;
    }
    const from = days.find((entry) => entry.index === selected) ?? null;
    if (from) swap(from, day.index);
  }

  return (
    <section className="essband" aria-label="Woche Mo bis So">
      <div className="essband__head">
        <h2 className="essband__title"><Icon name="week" size={22} /> Tagesband</h2>
        {notice ?? note ?? (editable ? "Tag antippen, zweiten Tag antippen oder Karte ziehen." : null) ? (
          <p className="essband__hint">
            {notice ?? note ?? "Tag antippen, zweiten Tag antippen oder Karte ziehen."}
          </p>
        ) : null}
      </div>
      <ol className="essband__row">
        {days.map((day) => {
          const filled = Boolean(day.cardId && day.title);
          return (
            <li className="essband__slot" key={day.index}>
              <button
                type="button"
                className={`essband__day${filled ? " is-filled" : " is-empty"}${
                  selected === day.index ? " is-selected" : ""
                }${moving === day.index ? " is-moving" : ""}`}
                style={day.color ? { borderTopColor: day.color } : undefined}
                draggable={editable && filled}
                disabled={!editable || pending}
                aria-pressed={selected === day.index}
                title={day.title ?? undefined}
                data-day={day.index}
                onPointerDown={(event) => {
                  if (event.pointerType === "touch" && filled) {
                    touchStart.current = { day, x: event.clientX, y: event.clientY };
                  }
                }}
                onPointerUp={(event) => {
                  const start = touchStart.current;
                  touchStart.current = null;
                  if (!start) return;
                  const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
                  if (distance < 24) return;
                  suppressClick.current = true;
                  const target = document
                    .elementFromPoint(event.clientX, event.clientY)
                    ?.closest<HTMLElement>("[data-day]");
                  if (target) swap(start.day, Number(target.dataset.day));
                }}
                onPointerCancel={() => {
                  touchStart.current = null;
                }}
                onClick={() => tap(day)}
                onDragStart={() => {
                  dragSource.current = day;
                  setMoving(day.index);
                }}
                onDragEnd={() => {
                  dragSource.current = null;
                  setMoving(null);
                }}
                onDragOver={(event) => {
                  if (dragSource.current) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragSource.current) swap(dragSource.current, day.index);
                  dragSource.current = null;
                  setMoving(null);
                }}
              >
                <span className="essband__weekday">{day.label}</span>
                <span className="essband__date">{day.date}</span>
                {filled ? (
                  <>
                    <span className="essband__dish essband__dish--full">{day.title}</span>
                    <span className="essband__dish essband__dish--short">{day.short}</span>
                    <span className="essband__stage">{day.stage}</span>
                  </>
                ) : (
                  <span className="essband__empty">frei</span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
