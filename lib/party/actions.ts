/**
 * Server-Actions des Partymodus. Platz und Person kommen aus der Sitzung,
 * nie aus dem Formular; jede Regel prüft zusätzlich `game.ts`.
 */
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
import { buyItem, buyStar, rejoinParty, rollTurn } from "./game";
import { getParty, joinPartyByCode, mutateParty, openParty, startPartyByCode } from "./runtime";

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
    return { id: `p:${viewer.personId}`, name: viewer.name, avatarSeed: person?.avatarSeed ?? null };
  }
  return { id: `g:${viewer.sessionId}`, name: "Gast", avatarSeed: null };
}

function readCode(formData: FormData): string {
  return String(formData.get("code") ?? "").replace(/\D/g, "").slice(0, 4);
}

export async function openPartyAction(): Promise<void> {
  const viewer = await getViewer();
  if (viewer?.kind !== "family") redirect("/party?fehler=gast");
  const seat = await mySeat();
  const party = openParty(seat, randomUUID());
  redirect(`/party/${party.code}`);
}

export async function joinPartyAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  if (!getParty(code)) redirect("/party?fehler=code");
  try {
    joinPartyByCode(code, seat);
  } catch {
    // Volle Partie oder schon gestartet: die Seite sagt es.
  }
  redirect(`/party/${code}`);
}

export async function startPartyAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const party = getParty(code);
  if (!party || party.players[0]?.id !== seat.id) redirect(`/party/${code}`);
  try {
    startPartyByCode(code);
  } catch {
    // Zu wenige Plätze – die Seite sagt es.
  }
}

export async function rollAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateParty(code, (state) => {
    try {
      return rollTurn(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

export async function buyItemAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  const itemId = String(formData.get("item") ?? "");
  mutateParty(code, (state) => {
    try {
      return buyItem(state, seat.id, itemId, Date.now());
    } catch {
      return state;
    }
  });
}

export async function buyStarAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateParty(code, (state) => {
    try {
      return buyStar(state, seat.id, Date.now());
    } catch {
      return state;
    }
  });
}

/** Nach einem Verbindungsabbruch: Platz innerhalb von 60 Sekunden zurückholen. */
export async function rejoinAction(formData: FormData): Promise<void> {
  const seat = await mySeat();
  const code = readCode(formData);
  mutateParty(code, (state) => rejoinParty(state, seat.id, Date.now()).state);
}
