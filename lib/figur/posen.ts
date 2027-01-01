/** Fünf Posen der Figur: Namen und kurze Kennung für Bühne und Editor. */
export type PoseId = "stehen" | "winken" | "jubeln" | "denken" | "verlieren";

export interface PoseDef {
  id: PoseId;
  label: string;
}

export const POSEN: readonly PoseDef[] = [
  { id: "stehen", label: "Stehen" },
  { id: "winken", label: "Winken" },
  { id: "jubeln", label: "Jubeln" },
  { id: "denken", label: "Denken" },
  { id: "verlieren", label: "Verlieren" },
] as const;

export const POSEN_IDS: readonly PoseId[] = POSEN.map((entry) => entry.id);

export function istPose(wert: unknown): wert is PoseId {
  return typeof wert === "string" && POSEN_IDS.includes(wert as PoseId);
}

export function poseLabel(id: PoseId): string {
  return POSEN.find((entry) => entry.id === id)?.label ?? "Stehen";
}
