/**
 * Server-Actions der Spielewelt (Etappe E1).
 *
 * Dieselbe Anmeldung wie überall: Familie über den Familien-Code, Gäste über
 * den bestehenden sechsstündigen Gastmodus. Keine zweite Anmeldung, keine
 * Datenbank – Räume leben nur im Speicher.
 */
"use server";

import { redirect } from "next/navigation";
import {
  clearAttempts,
  clientIp,
  createEphemeralGuestSession,
  getViewer,
  isIpLocked,
  noteFailure,
} from "./auth";
import {
  addWeltPlayer,
  getWeltRoom,
  openWeltRoom,
  readyWelt,
  restartWeltRoom,
  startWeltRoom,
} from "./spielewelt/runtime";
import { WELT_TTL_MS } from "./spielewelt/engine";

async function me() {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  return {
    viewer,
    id: viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`,
    name: viewer.kind === "family" ? viewer.name : "Gast",
    guest: viewer.kind === "guest",
  };
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function weltOpenAction(): Promise<void> {
  const player = await me();
  if (player.guest) redirect("/spiele?fehler=welt");
  const room = openWeltRoom({ id: player.id, name: player.name, guest: false });
  redirect(`/spiele/welt?code=${room.code}`);
}

export async function weltJoinAction(formData: FormData): Promise<void> {
  const code = field(formData, "code").replace(/\D/g, "").slice(0, 4);
  if (code.length !== 4) redirect("/spiele/welt/beitreten?fehler=code");

  const ip = await clientIp();
  if (isIpLocked(ip)) redirect("/spiele/welt/beitreten?fehler=gesperrt");
  const room = getWeltRoom(code);
  if (!room) {
    noteFailure(ip);
    redirect("/spiele/welt/beitreten?fehler=code");
  }

  const viewer = await getViewer();
  const guestName = field(formData, "name").trim().slice(0, 20) || "Gast";
  let id: string;
  let name: string;
  let guest: boolean;
  if (viewer === null) {
    // Wie beim Spielabend: eine Sitzung, die nur für diesen Abend gilt.
    id = `g:${await createEphemeralGuestSession(WELT_TTL_MS)}`;
    name = guestName;
    guest = true;
  } else if (viewer.kind === "family") {
    id = `p:${viewer.personId}`;
    name = viewer.name;
    guest = false;
  } else {
    id = `g:${viewer.sessionId}`;
    name = guestName;
    guest = true;
  }

  clearAttempts(ip);
  try {
    addWeltPlayer(code, { id, name, guest });
  } catch {
    // Voll oder schon gestartet – die Handy-Seite zeigt den Stand.
  }
  redirect(`/spiele/welt/${code}`);
}

export async function weltReadyAction(formData: FormData): Promise<void> {
  const player = await me();
  const code = field(formData, "code").replace(/\D/g, "").slice(0, 4);
  const ready = field(formData, "ready") === "1";
  readyWelt(code, player.id, ready);
}

export async function weltStartAction(formData: FormData): Promise<void> {
  const player = await me();
  const code = field(formData, "code").replace(/\D/g, "").slice(0, 4);
  try {
    startWeltRoom(code, player.id);
  } catch {
    // Nur die Gastgeber-Person startet und nur mit allen Bereiten.
  }
}

export async function weltRestartAction(formData: FormData): Promise<void> {
  const player = await me();
  const code = field(formData, "code").replace(/\D/g, "").slice(0, 4);
  try {
    restartWeltRoom(code, player.id);
  } catch {
    // siehe oben
  }
}
