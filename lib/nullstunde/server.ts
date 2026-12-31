import type { Viewer } from "@/lib/access";
import type {
  NullstundeEdition,
  NullstundeHandAktion,
  NullstundeSchwierigkeit,
  NullstundeTvAktion,
} from "./types";

function actionIdAus(b: Record<string, unknown>): { actionId?: string } {
  return typeof b.actionId === "string" && b.actionId.length >= 1 && b.actionId.length <= 80
    ? { actionId: b.actionId }
    : {};
}

/** Handy-Aktion: Whitelist, nur Ziffern 0–9, nur bekannte Felder. */
export function parseNullstundeHandAktion(body: unknown): NullstundeHandAktion | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const actionId = actionIdAus(b);
  switch (type) {
    case "CLAIM_INPUT":
    case "TRIGGER_LOCKDOWN":
    case "PING":
      return { type, ...actionId };
    case "ENTER_DIGIT":
      if (typeof b.ziffer !== "number" || !Number.isInteger(b.ziffer) || b.ziffer < 0 || b.ziffer > 9) {
        return null;
      }
      return { type: "ENTER_DIGIT", ziffer: b.ziffer, ...actionId };
    case "VOTE":
      if (typeof b.zielId !== "string" || b.zielId.length < 1 || b.zielId.length > 80) return null;
      return { type: "VOTE", zielId: b.zielId, ...actionId };
    default:
      return null;
  }
}

/** TV-Aktion: Einstellungen, Start, NOCHMAL. */
export function parseNullstundeTvAktion(body: unknown): NullstundeTvAktion | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const actionId = actionIdAus(b);
  switch (type) {
    case "START":
    case "NOCHMAL":
      return { type, ...actionId };
    case "SET_SETTINGS": {
      const schwierigkeit: NullstundeSchwierigkeit | null =
        b.schwierigkeit === "STANDARD" || b.schwierigkeit === "ESKALATION" ? b.schwierigkeit : null;
      const edition: NullstundeEdition | null =
        b.edition === "STANDARD" || b.edition === "TRINK" ? b.edition : null;
      if (!schwierigkeit || !edition) return null;
      if (b.tarnHinweis !== undefined && typeof b.tarnHinweis !== "boolean") return null;
      return {
        type: "SET_SETTINGS",
        schwierigkeit,
        edition,
        ...(typeof b.tarnHinweis === "boolean" ? { tarnHinweis: b.tarnHinweis } : {}),
        ...actionId,
      };
    }
    default:
      return null;
  }
}

/**
 * Handy-Kennung für NULLSTUNDE: dieselbe Form wie bei Activity, Connect und
 * KOPFGELD. Gäste sind `g:<sessionId>`, Familienmitglieder `p:<personId>`.
 * Der reine TV-Zugang spielt nie am Handy.
 */
export function nullstundePlayerIdForViewer(viewer: Viewer | null): string | null {
  if (!viewer) return null;
  if (viewer.kind === "family") {
    if (viewer.role === "TV") return null;
    return `p:${viewer.personId}`;
  }
  return `g:${viewer.sessionId}`;
}

export function nullstundeNameForViewer(viewer: Viewer): string {
  return viewer.kind === "family" ? viewer.name : "Gast";
}
