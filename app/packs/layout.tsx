import type { ReactNode } from "react";
import "@/components/packs/dishsheet.css";
import "./packs.css";

export default function PacksLayout({ children }: { children: ReactNode }) {
  return <div className="packs-app">{children}</div>;
}
