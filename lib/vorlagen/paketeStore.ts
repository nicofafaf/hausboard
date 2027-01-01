/**
 * W5 P13: Paketstand in der Setting-Tabelle. Kein Schemawechsel; kaputte
 * Werte fallen still auf den leeren Stand zurück.
 */
import { getSetting, setSetting } from "@/lib/repo";
import { PAKET_STATUS_KEY, parsePaketStand, type PaketStand } from "./pakete";

export async function ladePaketStand(): Promise<PaketStand> {
  try {
    return parsePaketStand(await getSetting(PAKET_STATUS_KEY));
  } catch {
    return { pakete: {}, updatedAt: "" };
  }
}

export async function speicherePaketStand(stand: PaketStand): Promise<void> {
  await setSetting(PAKET_STATUS_KEY, JSON.stringify(stand));
}
