import type { Metadata } from "next";
import FamiliePartyLocal from "@/components/games/familieparty/v2/FamiliePartyLocal";

export const metadata: Metadata = {
  title: "FamilieParty · Brettabend",
};

export default function FamiliePartyBrettPage() {
  return <FamiliePartyLocal />;
}
