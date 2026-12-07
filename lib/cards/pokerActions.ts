/**
 * Server-Actions für den Pokerabend. Platz und Person kommen aus der Sitzung,
 * nie aus dem Formular; jede Regel prüft zusätzlich `poker.ts`.
 */
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
import {
  callBet,
  discardCards,
  finishEvening,
  foldHand,
  nextHand,
  rebuy,
  showHand,
} from "./poker";
import { dealPoker, getPoker, joinPoker, mutatePoker, openPoker } from "./pokerRuntime";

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

function safe(code: string, run: () => void): void {
  try {
    run();
  } catch {
    // Regelverstoß: der nächste Takt zeigt den echten Zustand.
  }
}

export async function openPokerAction(): Promise<void> {
  const viewer = await getViewer();
  if (viewer?.kind !== "family") redirect("/poker?fehler=gast");
  const seat = await mySeat();
  const table = openPoker(seat, randomUUID());
  redirect(`/poker/${table.code}`);
}

export async function joinPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  if (!getPoker(code)) redirect("/poker?fehler=code");
  safe(code, () => joinPoker(code, seat));
  redirect(`/poker/${code}`);
}

export async function dealPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getPoker(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/poker/${code}`);
  safe(code, () => dealPoker(code));
}

export async function discardPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const ids = formData.getAll("card").map(String).filter(Boolean);
  mutatePoker(code, (state) => {
    try {
      return discardCards(state, seat.id, ids, Date.now());
    } catch {
      return state;
    }
  });
}

export async function callPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutatePoker(code, (state) => {
    try {
      return callBet(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function foldPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutatePoker(code, (state) => {
    try {
      return foldHand(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function showPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutatePoker(code, (state) => {
    try {
      return showHand(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function nextHandAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getPoker(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/poker/${code}`);
  mutatePoker(code, (state) => {
    try {
      return nextHand(state, Date.now());
    } catch {
      return state;
    }
  });
}

export async function rebuyAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutatePoker(code, (state) => {
    try {
      return rebuy(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function finishPokerAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const table = getPoker(code);
  if (!table || table.players[0]?.id !== seat.id) redirect(`/poker/${code}`);
  mutatePoker(code, (state) => finishEvening(state, Date.now()));
}
