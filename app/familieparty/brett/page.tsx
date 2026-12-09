import type { Metadata } from "next";
import FamiliePartyLocal from "@/components/familieparty/v2/FamiliePartyLocal";
import BrettStage3D from "@/components/familieparty/brett3d/BrettStage3D";
import { brettViewFrom } from "@/lib/familieparty/brett-budget";

export const metadata: Metadata = {
  title: "FamilieParty · Brettabend",
};

/**
 * Das 2D-Brett bleibt Standard. Die 3D-Ansicht ist eine Umschaltung:
 * `?ansicht=3d` oder die Konfiguration `NEXT_PUBLIC_FP_BRETT_3D=1`.
 */
export default async function FamiliePartyBrettPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const requested = typeof params.ansicht === "string" ? params.ansicht : undefined;
  if (brettViewFrom(requested, process.env.NEXT_PUBLIC_FP_BRETT_3D) === "3d") {
    return <BrettStage3D />;
  }
  return <FamiliePartyLocal />;
}
