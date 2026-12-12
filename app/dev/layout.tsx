import type { ReactNode } from "react";
import "@/app/packs/packs.css";
import "./dev.css";

export default function DevLayout({ children }: { children: ReactNode }) {
  return <div className="dev">{children}</div>;
}
