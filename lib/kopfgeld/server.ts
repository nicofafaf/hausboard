import type { Viewer } from "@/lib/access";
import type { BankRisiko, KopfgeldAktion, SabotageKarte } from "./types";

const KARTEN: SabotageKarte[] = [
  "SPIEGEL",
  "ZOLL",
  "FESSEL",
  "SCHILD",
  "TAUSCH",
  "BLINDER_WURF",
  "DOPPELDRUCK",
  "ZIELWECHSEL",
];

export function parseKopfgeldAktion(body: unknown): KopfgeldAktion | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const actionId = typeof b.actionId === "string" && b.actionId.length <= 80 ? b.actionId : undefined;
  const karte = typeof b.karte === "string" && (KARTEN as string[]).includes(b.karte) ? (b.karte as SabotageKarte) : null;
  const zielId = typeof b.zielId === "string" && b.zielId.length <= 80 ? b.zielId : "";
  const nonce = typeof b.nonce === "string" && b.nonce.length <= 80 ? b.nonce : "";
  const wert = typeof b.wert === "number" && Number.isFinite(b.wert) ? b.wert : undefined;
  const text = typeof b.text === "string" ? b.text.slice(0, 60) : undefined;
  const maske =
    Array.isArray(b.maske) && b.maske.length === 3 && b.maske.every((x) => typeof x === "boolean")
      ? (b.maske as [boolean, boolean, boolean])
      : undefined;
  switch (type) {
    case "START":
    case "RESTART":
    case "ROLL":
    case "DECLINE_COUNTER":
      return { type, actionId };
    case "SET_SETTINGS": {
      const length = b.length === "standard" || b.length === "blitz" ? b.length : null;
      const edition = b.edition === "standard" || b.edition === "trink" ? b.edition : null;
      if (length === null || edition === null) return null;
      return { type, length, edition, actionId };
    }
    case "PLAY_CARD":
      if (!karte) return null;
      return { type, karte, zielId, actionId };
    case "COUNTER":
      if (!karte) return null;
      return { type, karte, actionId };
    case "ARENA_TARGET":
      return { type, zielId, actionId };
    case "BANK": {
      const risiko = b.risiko === "SICHER" || b.risiko === "HOCH" || b.risiko === "ALL_IN" ? (b.risiko as BankRisiko) : null;
      if (!risiko) return null;
      return { type, risiko, actionId };
    }
    case "DUEL_INPUT": {
      const art = b.art;
      if (art !== "TAP" && art !== "ZAHL" && art !== "STOP" && art !== "WUERFEL" && art !== "WORT") return null;
      return { type, art, wert, text, maske, nonce, actionId };
    }
    default:
      return null;
  }
}

export function istTvAktionErlaubt(aktion: KopfgeldAktion): boolean {
  return aktion.type === "SET_SETTINGS" || aktion.type === "START" || aktion.type === "RESTART";
}

/**
 * Handy-Kennung für KOPFGELD: dieselbe Form wie bei Activity und Connect.
 * Gäste sind `g:<sessionId>`, Familienmitglieder `p:<personId>`. Der reine
 * TV-Zugang spielt nie am Handy.
 */
export function kopfgeldPlayerIdForViewer(viewer: Viewer | null): string | null {
  if (!viewer) return null;
  if (viewer.kind === "family") {
    if (viewer.role === "TV") return null;
    return `p:${viewer.personId}`;
  }
  return `g:${viewer.sessionId}`;
}

export function kopfgeldNameForViewer(viewer: Viewer): string {
  return viewer.kind === "family" ? viewer.name : "Gast";
}
