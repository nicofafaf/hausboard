import type { ReactNode } from "react";
import "@/components/essen/budget.css";
import "./essen.css";
import "./essen-welle-e.css";
import "../handy-welle5.css";

export default function EssenLayout({ children }: { children: ReactNode }) {
  return <div className="ess">{children}</div>;
}
