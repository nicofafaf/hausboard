import type { ReactNode } from "react";
import "./packs.css";

export default function PacksLayout({ children }: { children: ReactNode }) {
  return <div className="packs-app">{children}</div>;
}
