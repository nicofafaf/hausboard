import type { ReactNode } from "react";
import "./essen.css";

export default function EssenLayout({ children }: { children: ReactNode }) {
  return <div className="ess">{children}</div>;
}
