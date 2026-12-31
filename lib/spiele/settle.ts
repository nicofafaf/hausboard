/**
 * Übergabe beendeter Runden an die Spiel-Chronik und das Rekordbuch. Die
 * Räume von Activity, Kopfgeld, Nullstunde und Schwarzmarkt leben im
 * Speicher; hier wird aus dem fertigen Raum ein Chronik-Eintrag gebaut und
 * einmalig gespeichert. Aufrufer sind die Zustandsrouten der Spiele
 * (idempotent über `ref`).
 */
import { getActivityRoom } from "@/lib/activity/runtime";
import { getKopfgeldRoom } from "@/lib/kopfgeld/runtime";
import { getNullstundeRoom } from "@/lib/nullstunde/runtime";
import { getSchwarzmarktRoom } from "@/lib/schwarzmarkt/runtime";
import {
  chronikAusActivity,
  chronikAusKopfgeld,
  chronikAusNullstunde,
  chronikAusSchwarzmarkt,
  settleChronik,
  type ChronikEintrag,
} from "./chronik";
import { settleAlbum } from "./album";
import { settleRekorde } from "./rekorde";
import { settleRuhm } from "./ruhm";

async function uebernehmen(eintrag: ChronikEintrag | null): Promise<void> {
  if (!(await settleChronik(eintrag))) return;
  await settleRekorde(eintrag);
  await settleRuhm(eintrag);
  await settleAlbum(eintrag);
}

export async function settleActivityRoom(code: string): Promise<void> {
  const room = getActivityRoom(code);
  if (room) await uebernehmen(chronikAusActivity(room));
}

export async function settleKopfgeldRoom(code: string): Promise<void> {
  const room = getKopfgeldRoom(code);
  if (room) await uebernehmen(chronikAusKopfgeld(room));
}

export async function settleNullstundeRoom(code: string): Promise<void> {
  const room = getNullstundeRoom(code);
  if (room) await uebernehmen(chronikAusNullstunde(room));
}

export async function settleSchwarzmarktRoom(code: string): Promise<void> {
  const room = getSchwarzmarktRoom(code);
  if (room) await uebernehmen(chronikAusSchwarzmarkt(room));
}
