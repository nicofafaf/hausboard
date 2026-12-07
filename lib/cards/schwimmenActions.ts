/**
 * Server-Actions für Schwimmen. Platz und Person kommen aus der Sitzung,
 * nie aus dem Formular; jede Regel prüft zusätzlich `schwimmen.ts`.
 */
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
import {
  discardDrawn,
  drawFromDeck,
  knock,
  nextRound,
  takeDiscard,
} from "./schwimmen";
import {
  dealSchwimmen,
  getSchwimmen,
  joinSchwimmen,
  mutateSchwimmen,
  openSchwimmen,
} from "./schwimmenRuntime";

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

export async function openSchwimmenAction(): Promise<void> {
  const viewer = await getViewer();
  if (viewer?.kind !== "family") redirect("/karten?fehler=gast");
  const seat = await mySeat();
  const table = openSchwimmen(seat, randomUUID());
  redirect(`/karten/${table.code}`);
}

export async function joinSchwimmenAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getSchwimmen(code);
  if (!table) redirect("/karten?fehler=code");
  joinSchwimmen(code, seat);
  redirect(`/karten/${code}`);
}

/** Geben darf, wer den Tisch eröffnet hat. */
export async function dealSchwimmenAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getSchwimmen(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/karten/${code}`);
  try {
    dealSchwimmen(code);
  } catch {
    // Weniger als zwei Plätze – die Seite sagt es.
  }
}

export async function takeDiscardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const cardId = String(formData.get("card") ?? "");
  mutateSchwimmen(code, (state) => {
    try {
      return takeDiscard(state, seat.id, cardId, Date.now());
    } catch {
      return state;
    }
  });
}

export async function drawCardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateSchwimmen(code, (state) => {
    try {
      return drawFromDeck(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function discardAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const cardId = String(formData.get("card") ?? "");
  mutateSchwimmen(code, (state) => {
    try {
      return discardDrawn(state, seat.id, cardId, Date.now());
    } catch {
      return state;
    }
  });
}

export async function knockAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateSchwimmen(code, (state) => {
    try {
      return knock(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function nextRoundAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getSchwimmen(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/karten/${code}`);
  mutateSchwimmen(code, (state) => {
    try {
      return nextRound(state, Date.now());
    } catch {
      return state;
    }
  });
}
