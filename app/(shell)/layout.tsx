import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";

/** Gemeinsamer Rahmen der Konsole-Bereiche: eine Fläche, keine Tab-Leiste. */
export default async function ShellLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");
  return <div className="areashell">{children}</div>;
}
