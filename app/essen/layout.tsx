import type { ReactNode } from "react";
import "@/components/essen/budget.css";
import "./essen.css";

export default function EssenLayout({ children }: { children: ReactNode }) {
  return <div className="ess">{children}</div>;
}
