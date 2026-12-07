import type { ReactNode } from "react";
import "./party.css";

export default function PartyLayout({ children }: { children: ReactNode }) {
  return <div className="party">{children}</div>;
}
