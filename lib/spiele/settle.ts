/**
 * Übergabe beendeter Runden an die Spiel-Chronik. Die Räume von Activity,
 * Kopfgeld, Nullstunde und Schwarzmarkt leben im Speicher; hier wird aus dem
 * fertigen Raum ein Chronik-Eintrag gebaut und einmalig gespeichert. Aufrufer
 * sind die Zustands- und Aktionsrouten der Spiele (idempotent über `ref`).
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
} from "./chronik";

export async function settleActivityRoom(code: string): Promise<void> {
  const room = getActivityRoom(code);
  if (room) await settleChronik(chronikAusActivity(room));
}

export async function settleKopfgeldRoom(code: string): Promise<void> {
  const room = getKopfgeldRoom(code);
  if (room) await settleChronik(chronikAusKopfgeld(room));
}

export async function settleNullstundeRoom(code: string): Promise<void> {
  const room = getNullstundeRoom(code);
  if (room) await settleChronik(chronikAusNullstunde(room));
}

export async function settleSchwarzmarktRoom(code: string): Promise<void> {
  const room = getSchwarzmarktRoom(code);
  if (room) await settleChronik(chronikAusSchwarzmarkt(room));
}
