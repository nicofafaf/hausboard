import type { ReactNode } from "react";
import "./shell.css";

/** Gemeinsamer Rahmen der Konsole-Bereiche: eine Fläche, keine Tab-Leiste. */
export default function ShellLayout({ children }: { children: ReactNode }) {
  return <div className="areashell">{children}</div>;
}
