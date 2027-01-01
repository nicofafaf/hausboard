import { describe, expect, it } from "vitest";
import { POSEN, POSEN_IDS, POSE_ZIELE, istPose, poseLabel } from "./posen";

describe("W3 M2 – Posen", () => {
  it("hat genau fünf Posen mit deutschen Namen", () => {
    expect(POSEN).toHaveLength(5);
    expect(POSEN_IDS).toEqual(["stehen", "winken", "jubeln", "denken", "verlieren"]);
    expect(POSEN.map((p) => p.label)).toEqual(["Stehen", "Winken", "Jubeln", "Denken", "Verlieren"]);
    for (const pose of POSEN) {
      expect(istPose(pose.id)).toBe(true);
      expect(poseLabel(pose.id)).toBe(pose.label);
    }
    expect(istPose("springen")).toBe(false);
  });

  it("hat für jede Pose ein eigenes 3D-Ziel", () => {
    expect(Object.keys(POSE_ZIELE).sort()).toEqual([...POSEN_IDS].sort());
    const unterscheidbar = new Set(
      POSEN_IDS.map((id) => JSON.stringify(POSE_ZIELE[id])),
    );
    expect(unterscheidbar.size).toBe(5);
    // Winken und Jubeln heben die Arme, Verlieren lässt den Kopf sinken.
    expect(POSE_ZIELE.winken.rArm[1]).toBeGreaterThan(1.5);
    expect(POSE_ZIELE.jubeln.lArm[1]).toBeLessThan(-1.5);
    expect(POSE_ZIELE.verlieren.kopf[0]).toBeGreaterThan(0.1);
  });
});
