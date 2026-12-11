/**
 * Server-Actions der Spielewelt (Etappe E2).
 *
 * Dieselbe Anmeldung wie überall: Familie über den Familien-Code, Gäste über
 * den bestehenden sechsstündigen Gastmodus oder ganz ohne Konto. Keine zweite
 * Anmeldung, keine Datenbank – Räume und Serien leben nur im Speicher.
 */
"use server";

import { forbidden, redirect } from "next/navigation";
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
  endWeltSeries,
  getWeltRoom,
  nextWeltMatch,
  openWeltRoom,
  readyWelt,
  resetWeltSeries,
  resolveWeltPlayer,
  startWeltRoom,
} from "./spielewelt/runtime";
import { WELT_TTL_MS } from "./spielewelt/engine";
import { readWeltResume, writeWeltResume } from "./spielewelt/resume";
import { loadPerson } from "./repo";

async function me() {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();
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

function codeOf(formData: FormData): string {
  return field(formData, "code").replace(/\D/g, "").slice(0, 4);
}

function avatarFor(person: { avatarSeed: string | null } | null): string | null {
  return person?.avatarSeed ?? null;
}

export async function weltOpenAction(): Promise<void> {
  const player = await me();
  if (player.guest) redirect("/bereich/spiele?fehler=welt");
  const person = await loadPerson(player.viewer.kind === "family" ? player.viewer.personId : "");
  const { room, token } = openWeltRoom({
    id: player.id,
    name: player.name,
    guest: false,
    avatarSeed: avatarFor(person),
  });
  await writeWeltResume(room.code, token);
  redirect(`/spiele/welt?code=${room.code}`);
}

export async function weltJoinAction(formData: FormData): Promise<void> {
  const code = codeOf(formData);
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
  const token = await readWeltResume(code);
  let id: string;
  let name: string;
  let guest: boolean;
  let person: Awaited<ReturnType<typeof loadPerson>> = null;

  if (viewer === null) {
    // Wie beim Spielabend: eine Sitzung, die nur für diesen Abend gilt.
    id = `g:${await createEphemeralGuestSession(WELT_TTL_MS)}`;
    name = guestName;
    guest = true;
  } else if (viewer.kind === "family") {
    id = `p:${viewer.personId}`;
    name = viewer.name;
    guest = false;
    person = await loadPerson(viewer.personId);
  } else {
    id = `g:${viewer.sessionId}`;
    name = guestName;
    guest = true;
  }

  clearAttempts(ip);
  try {
    const joined = addWeltPlayer(
      code,
      { id, name, guest, avatarSeed: avatarFor(person) },
      token,
    );
    if (joined.token) await writeWeltResume(code, joined.token);
  } catch {
    // Voll oder schon gestartet – die Handy-Seite zeigt den Stand.
  }
  redirect(`/spiele/welt/${code}`);
}

export async function weltReadyAction(formData: FormData): Promise<void> {
  const player = await me();
  const code = codeOf(formData);
  const token = await readWeltResume(code);
  const playerId = resolveWeltPlayer(code, player.id, token) ?? player.id;
  readyWelt(code, playerId, field(formData, "ready") === "1");
}

export async function weltStartAction(formData: FormData): Promise<void> {
  const player = await me();
  try {
    startWeltRoom(codeOf(formData), player.id, field(formData, "force") === "1");
  } catch {
    // Nur die Gastgeber-Person startet; „force“ bleibt eine bewusste Auswahl.
  }
}

export async function weltNextAction(formData: FormData): Promise<void> {
  const player = await me();
  try {
    nextWeltMatch(codeOf(formData), player.id);
  } catch {
    // Nur die Gastgeber-Person, nur nach einer Runde.
  }
}

export async function weltEndSeriesAction(formData: FormData): Promise<void> {
  const player = await me();
  try {
    endWeltSeries(codeOf(formData), player.id);
  } catch {
    // Nur die Gastgeber-Person, nur nach einer Runde.
  }
}

export async function weltResetAction(formData: FormData): Promise<void> {
  const player = await me();
  try {
    resetWeltSeries(codeOf(formData), player.id);
  } catch {
    // Nur die Gastgeber-Person, nur nach einer Runde.
  }
}

/** Kompatibilität: „Nochmal“ setzt die Serie zurück. */
export async function weltRestartAction(formData: FormData): Promise<void> {
  const player = await me();
  try {
    resetWeltSeries(codeOf(formData), player.id);
  } catch {
    // siehe oben
  }
}
