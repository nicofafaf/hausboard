import Link from "next/link";

export const metadata = { title: "Kein Zugang · HausBoard" };

export default function ForbiddenPage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeContent: "center",
        gap: 16,
        padding: 24,
        background: "#0b0d10",
        color: "#f2efe9",
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 32 }}>Du hast keinen Zugang. Frag eine berechtigte Person.</h1>
      <Link
        href="/"
        style={{
          justifySelf: "center",
          minHeight: 44,
          display: "inline-flex",
          alignItems: "center",
          padding: "0 18px",
          borderRadius: 999,
          border: "1px solid rgba(201,162,39,0.7)",
          color: "#f2efe9",
          textDecoration: "none",
        }}
      >
        Heute
      </Link>
    </main>
  );
}
