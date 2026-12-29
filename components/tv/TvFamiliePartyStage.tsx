"use client";

import dynamic from "next/dynamic";
import type { PublicRoom } from "@/lib/games/engine";

// Die 3D-Bühne (three, GLB-Modelle) nur laden, wenn wirklich eine Partie läuft.
// Die Keyart-Seite /tv/familieparty bleibt so ohne three im Start-Bundle.
const FamiliePartyStage = dynamic(() => import("@/components/familieparty/stage/FamiliePartyStage"));

export default function TvFamiliePartyStage(props: {
  viewerName: string | null;
  viewerGuest: boolean;
  viewerId: string | null;
  view?: "play" | "tv";
  initialCode: string | null;
  initialRoom: PublicRoom | null;
}) {
  return <FamiliePartyStage {...props} />;
}
