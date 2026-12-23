import { applyRouteTags } from "@/lib/routeTags";

/**
 * Setzt die Routenklassen auf <body>, bevor der erste Inhalt gezeichnet wird.
 * Ohne body:has() im CSS und ohne sichtbares Umspringen beim Laden.
 */
export default function RouteTags() {
  const script = `(${applyRouteTags.toString()})(window.location.pathname);`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
