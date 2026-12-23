import { Laden } from "@/components/ui/hb";

/** Ruhiger Ladeplatzhalter der Konsole: feste Höhe, kein Springen. */
export default function Loading() {
  return (
    <main
      aria-label="Seite lädt"
      style={{
        minHeight: "100dvh",
        display: "grid",
        alignContent: "start",
        justifyItems: "center",
        padding: "24px 16px",
        background: "#0b0d10",
        color: "#f2efe9",
      }}
    >
      <div style={{ width: "min(100%, 560px)", display: "grid", gap: 12 }}>
        <Laden label="Wird geladen …" />
        {[88, 120, 88].map((height, index) => (
          <div
            key={index}
            aria-hidden="true"
            style={{
              height,
              borderRadius: 14,
              border: "1px solid rgba(242, 239, 233, 0.08)",
              background: "rgba(242, 239, 233, 0.04)",
            }}
          />
        ))}
      </div>
    </main>
  );
}
