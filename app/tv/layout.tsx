import TvPresencePing from "@/components/tv/TvPresencePing";

/** Jede TV-Seite meldet leise, dass der Fernseher läuft (für den TV-Status im Haus 3D). */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <TvPresencePing />
    </>
  );
}
