/**
 * Reine Regeln und Typen der einen Lobby – ohne Server-Importe, damit auch die
 * TV-Oberfläche sie nutzen kann.
 */
import type { PublicActivityState } from "@/lib/activity/engine";
import type { ConnectKind, ConnectRole } from "@/lib/connect/code";
import type { KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import type { NullstundeTvSicht } from "@/lib/nullstunde/types";
import type { SmTvSicht } from "@/lib/schwarzmarkt/types";

export const LOBBY_KINDS = [
  "activity",
  "kopfgeld",
  "nullstunde",
  "schwarzmarkt",
  "spiel",
  "buehne",
  "fernbedienung",
  "erinnerung",
  "zug",
] as const;
export type LobbyKind = (typeof LOBBY_KINDS)[number];

export const LOBBY_KIND_LABEL: Record<LobbyKind, string> = {
  activity: "Activity",
  kopfgeld: "Kopfgeld",
  nullstunde: "Nullstunde",
  schwarzmarkt: "Schwarzmarkt",
  spiel: "Spiel",
  buehne: "Bühne",
  fernbedienung: "Fernbedienung",
  erinnerung: "Erinnerung",
  zug: "Zug",
};

export function isLobbyKind(value: unknown): value is LobbyKind {
  return typeof value === "string" && (LOBBY_KINDS as readonly string[]).includes(value);
}

export interface LobbyDeviceView {
  /** Stabile Kennung der Person oder des Gastes (identityKey), nie das Cookie. */
  id: string;
  name: string;
  role: ConnectRole;
  roleLabel: string;
  teamId: string | null;
  teamName: string | null;
  online: boolean;
  isGuest: boolean;
}

export interface LobbyView {
  code: string;
  kind: LobbyKind;
  title: string;
  status: "open";
  sessionId: string;
  target: string;
  sessionKind: ConnectKind;
  roomCode: string | null;
  createdAt: number;
  expiresAt: number;
  devices: LobbyDeviceView[];
  /** Rollen, die zu dieser Lobby passen (am TV pro Gerät umschaltbar). */
  roles: ConnectRole[];
  activity: PublicActivityState | null;
  kopfgeld: KopfgeldTvSicht | null;
  nullstunde: NullstundeTvSicht | null;
  schwarzmarkt: SmTvSicht | null;
  rounds: readonly number[];
  turnOptions: readonly number[];
  game: { code: string; title: string; href: string; tvHref: string; phase: string } | null;
  version: string;
}
