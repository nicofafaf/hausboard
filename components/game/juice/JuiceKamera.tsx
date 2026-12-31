import type { ReactNode } from "react";

export type KameraZustand = "ruhig" | "zoom" | "schwenk" | "shake";

/**
 * Kamera-Hülle für eine Spielbühne: dezenter Zoom, sanfter Schwenk oder kurzer
 * Shake bewegen nur die Bühne (`transform`), nie den Fokus. Bei reduzierter
 * Bewegung bleibt die Bühne still (siehe juice.css).
 */
export default function JuiceKamera({
  zustand = "ruhig",
  children,
  className,
}: {
  zustand?: KameraZustand;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `jkam ${className}` : "jkam"} data-kamera={zustand}>
      {children}
    </div>
  );
}
