import type { ReactNode } from "react";
import ConsoleSubpage from "@/components/shell/ConsoleSubpage";

export default function VerwaltungLayout({ children }: { children: ReactNode }) {
  return <ConsoleSubpage>{children}</ConsoleSubpage>;
}
