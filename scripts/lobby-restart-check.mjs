#!/usr/bin/env node
/**
 * TV-Neustart behält die Lobby: öffnet eine Lobby, dann Server neu starten,
 * dann prüfen, dass Code, Geräte und Team noch da sind.
 *
 *   node scripts/lobby-restart-check.mjs open
 *   # Server neu starten
 *   node scripts/lobby-restart-check.mjs verify
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://127.0.0.1:3018";
const STATE = path.join("screenshots", "lobby", "restart-state.json");
const mode = process.argv[2] ?? "open";
const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256")
    .update(`${process.env.SESSION_SECRET ?? ""}:${token}`)
    .digest("hex");

async function createSession(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId,
      role,
      deviceName: "Lobby-Neustart",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

if (mode === "open") {
  const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
  const selina = await prisma.person.findFirst({ where: { name: "Selina" } });
  if (!nico || !selina) throw new Error("Seed fehlt.");
  const tvToken = await createSession(null, "TV");
  const nicoToken = await createSession(nico.id, "ADMIN");
  const selinaToken = await createSession(selina.id, "ADMIN");
  const tvCookie = `hausboard_tv=${tvToken}`;
  const open = await fetch(`${BASE}/api/lobby/open`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: tvCookie },
    body: JSON.stringify({ kind: "activity" }),
  });
  const opened = await open.json();
  const code = opened?.lobby?.code;
  if (!opened?.ok || !code) throw new Error(`Lobby öffnen fehlgeschlagen: ${JSON.stringify(opened)}`);
  for (const token of [nicoToken, selinaToken]) {
    const res = await fetch(`${BASE}/api/connect/redeem`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `hausboard_session=${token}` },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) throw new Error(`Beitritt fehlgeschlagen: ${res.status}`);
  }
  mkdirSync(path.dirname(STATE), { recursive: true });
  writeFileSync(STATE, JSON.stringify({ code, tvToken, nicoToken, selinaToken }, null, 2));
  const state = await (await fetch(`${BASE}/api/lobby/state`, { headers: { cookie: tvCookie } })).json();
  console.log(`Lobby offen: Code ${code}, Geräte: ${state.lobby.devices.map((d) => `${d.name} (${d.teamName})`).join(", ")}`);
} else {
  const saved = JSON.parse(readFileSync(STATE, "utf8"));
  const tvCookie = `hausboard_tv=${saved.tvToken}`;
  const state = await (await fetch(`${BASE}/api/lobby/state`, { headers: { cookie: tvCookie } })).json();
  const lobby = state?.lobby;
  const devices = lobby?.devices ?? [];
  const ok =
    lobby?.code === saved.code &&
    devices.length === 2 &&
    devices.some((d) => d.name === "Nico" && d.teamName === "Team Messing") &&
    devices.some((d) => d.name === "Selina" && d.teamName === "Team Licht");
  console.log(
    ok
      ? `OK   Nach TV-Neustart: Lobby ${lobby.code} mit ${devices.map((d) => `${d.name} (${d.teamName})`).join(", ")} erhalten`
      : `FAIL Nach TV-Neustart: ${JSON.stringify(lobby ?? state).slice(0, 300)}`,
  );
  const closed = await fetch(`${BASE}/api/lobby/close`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: tvCookie },
    body: JSON.stringify({ code: saved.code }),
  });
  const oldRes = await fetch(`${BASE}/api/connect/redeem`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `hausboard_session=${saved.nicoToken}` },
    body: JSON.stringify({ code: saved.code }),
  });
  const oldOk = oldRes.status === 410;
  console.log(oldOk ? "OK   Alter Code nach Schließen abgelehnt" : `FAIL Alter Code: ${oldRes.status}`);
  await prisma.session.deleteMany({ where: { deviceName: "Lobby-Neustart" } });
  await prisma.$disconnect();
  if (!ok || !oldOk) process.exit(1);
}
await prisma.$disconnect().catch(() => undefined);
