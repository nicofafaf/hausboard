import type { ReactNode } from "react";

export const metadata = {
  title: "FamilieParty · Bühne",
  description: "FamilieParty als Vollbild-Bühne: Start, Charaktere und Spiel in einer Ansicht.",
};

/** Die Bühne bringt ihre eigene Fläche mit; die HausBoard-Hülle bleibt außen vor. */
export default function FamiliePartyStageLayout({ children }: { children: ReactNode }) {
  return <div data-fp-stage-layout="true">{children}</div>;
}
