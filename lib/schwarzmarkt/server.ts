import type { Viewer } from "@/lib/access";
import type {
  SmEdition,
  SmHandAktion,
  SmLaenge,
  SmTvAktion,
} from "./types";

function actionIdAus(b: Record<string, unknown>): { actionId?: string } {
  return typeof b.actionId === "string" && b.actionId.length >= 1 && b.actionId.length <= 80
    ? { actionId: b.actionId }
    : {};
}

/** Handy-Aktion: Whitelist, nur bekannte Felder, feste Wertebereiche. */
export function parseSchwarzmarktHandAktion(body: unknown): SmHandAktion | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const actionId = actionIdAus(b);
  switch (type) {
    case "ZIEL_ANNEHMEN":
    case "GEBER_ANNEHMEN":
    case "GEBER_ZAHLEN":
    case "PING":
      return { type, ...actionId };
    case "WAEHLE_ZIEL":
      if (typeof b.zielId !== "string" || b.zielId.length < 1 || b.zielId.length > 80) return null;
      return { type: "WAEHLE_ZIEL", zielId: b.zielId, ...actionId };
    case "ZIEL_ZURUECKSCHIEBEN":
      if (typeof b.preis !== "number" || !Number.isFinite(b.preis)) return null;
      return { type: "ZIEL_ZURUECKSCHIEBEN", preis: b.preis, ...actionId };
    case "SEITENWETTE":
      if (b.tipp !== "WAHRHEIT" && b.tipp !== "BLUFF") return null;
      if (typeof b.einsatz !== "number" || !Number.isFinite(b.einsatz)) return null;
      return { type: "SEITENWETTE", tipp: b.tipp, einsatz: b.einsatz, ...actionId };
    case "GEBOT":
      if (typeof b.betrag !== "number" || !Number.isFinite(b.betrag)) return null;
      return { type: "GEBOT", betrag: b.betrag, ...actionId };
    default:
      return null;
  }
}

/** TV-Aktion: Einstellungen, Start, NOCHMAL. */
export function parseSchwarzmarktTvAktion(body: unknown): SmTvAktion | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const actionId = actionIdAus(b);
  switch (type) {
    case "START":
    case "NOCHMAL":
      return { type, ...actionId };
    case "SET_SETTINGS": {
      const laenge: SmLaenge | null = b.laenge === "STANDARD" || b.laenge === "BLITZ" ? b.laenge : null;
      const edition: SmEdition | null = b.edition === "STANDARD" || b.edition === "TRINK" ? b.edition : null;
      if (!laenge || !edition) return null;
      return { type: "SET_SETTINGS", laenge, edition, ...actionId };
    }
    default:
      return null;
  }
}

/**
 * Handy-Kennung für SCHWARZMARKT: dieselbe Form wie bei Activity, Connect,
 * KOPFGELD und NULLSTUNDE. Gäste sind `g:<sessionId>`, Familienmitglieder
 * `p:<personId>`. Der reine TV-Zugang spielt nie am Handy.
 */
export function schwarzmarktPlayerIdForViewer(viewer: Viewer | null): string | null {
  if (!viewer) return null;
  if (viewer.kind === "family") {
    if (viewer.role === "TV") return null;
    return `p:${viewer.personId}`;
  }
  return `g:${viewer.sessionId}`;
}

export function schwarzmarktNameForViewer(viewer: Viewer): string {
  return viewer.kind === "family" ? viewer.name : "Gast";
}
