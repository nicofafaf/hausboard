import type { ReactNode } from "react";
import ConsoleSubpage from "@/components/shell/ConsoleSubpage";

export default function EinstellungenLayout({ children }: { children: ReactNode }) {
  return <ConsoleSubpage>{children}</ConsoleSubpage>;
}
