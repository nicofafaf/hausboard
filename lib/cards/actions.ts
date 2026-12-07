/**
 * Server-Actions für den Kartentisch. Jede Aktion holt sich Sitz und Platz aus
 * der Sitzung – nie aus dem Formular. Damit kann niemand für einen anderen
 * Platz ziehen oder dessen Hand anfragen.
 */
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
import {
  clearOpen,
  deal,
  drawCard,
  playCard,
  revealCard,
} from "./table";
import { addSeat, getTable, mutateTable, openTable } from "./runtime";

interface Seat {
  id: string;
  name: string;
  avatarSeed: string | null;
}

async function mySeat(): Promise<Seat> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family") {
    const person = await loadPerson(viewer.personId);
    return {
      id: `p:${viewer.personId}`,
      name: viewer.name,
      avatarSeed: person?.avatarSeed ?? null,
    };
  }
  return { id: `g:${viewer.sessionId}`, name: "Gast", avatarSeed: null };
}

function readCode(formData: FormData): string {
  return String(formData.get("code") ?? "").replace(/\D/g, "").slice(0, 4);
}

export async function openTableAction(): Promise<void> {
  const seat = await mySeat();
  const viewer = await getViewer();
  if (viewer?.kind !== "family") redirect("/karten?fehler=gast");
  const table = openTable(seat, randomUUID());
  redirect(`/karten/${table.code}`);
}

export async function joinTableAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getTable(code);
  if (!table) redirect("/karten?fehler=code");
  addSeat(code, seat);
  redirect(`/karten/${code}`);
}

/** Geben darf, wer den Tisch eröffnet hat – der erste Platz. */
export async function dealTableAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getTable(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/karten/${code}`);
  mutateTable(code, (state) => deal(state, 5, Date.now()));
}

export async function drawCardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateTable(code, (state) => {
    try {
      return drawCard(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function revealCardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateTable(code, (state) => {
    try {
      return revealCard(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function playCardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const cardId = String(formData.get("card") ?? "");
  mutateTable(code, (state) => {
    try {
      return playCard(state, seat.id, cardId, Date.now());
    } catch {
      return state;
    }
  });
}

export async function clearOpenAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateTable(code, (state) => {
    try {
      return clearOpen(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}
