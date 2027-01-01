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

export interface PoseZiel {
  lArm: [number, number];
  lEllbow: number;
  rArm: [number, number];
  rEllbow: number;
  kopf: [number, number, number];
  koerper: [number, number, number];
  armZ: [number, number];
}

/** Winkel in Bogenmaß: Arm [vor/zurück, seitlich], Ellbogen, Kopf, Körper. */
export const POSE_ZIELE: Record<PoseId, PoseZiel> = {
  stehen: {
    lArm: [-0.02, -0.08],
    lEllbow: 0.08,
    rArm: [-0.02, 0.08],
    rEllbow: 0.08,
    kopf: [0, 0, 0],
    koerper: [0, 0, 0],
    armZ: [0, 0],
  },
  winken: {
    lArm: [-0.02, -0.08],
    lEllbow: 0.08,
    rArm: [-0.25, 2.35],
    rEllbow: 0.15,
    kopf: [0, 0, -0.05],
    koerper: [0, 0.22, 0],
    armZ: [0, 0],
  },
  jubeln: {
    lArm: [0.05, -2.45],
    lEllbow: -0.2,
    rArm: [0.05, 2.45],
    rEllbow: -0.2,
    kopf: [-0.12, 0, 0],
    koerper: [0, 0, 0],
    armZ: [0, 0],
  },
  denken: {
    lArm: [-0.02, -0.08],
    lEllbow: 0.08,
    rArm: [-0.75, 0.45],
    rEllbow: -2.05,
    kopf: [0.05, 0, 0.08],
    koerper: [-0.02, 0.25, 0],
    armZ: [0, 0],
  },
  verlieren: {
    lArm: [-0.15, -0.02],
    lEllbow: 0.18,
    rArm: [-0.15, 0.02],
    rEllbow: 0.18,
    kopf: [0.22, 0, 0],
    koerper: [0.08, 0.2, 0],
    armZ: [0, 0],
  },
};
