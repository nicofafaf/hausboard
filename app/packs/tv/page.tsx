import type { Metadata } from "next";
import Link from "next/link";
import PackTv from "@/components/packs/PackTv";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Packs · TV · HausBoard" };

/** TV-Bühne: zeigt dasselbe Pack, der Riss kommt vom Handy. */
export default async function PackTvPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);

  if (code.length !== 4) {
    return (
      <main className="packtv">
        <header className="packtv__head">
          <p className="packtv__kicker">Rezept-Kisten</p>
          <h1 className="packtv__title">TV-Code eingeben</h1>
        </header>
        <form className="packtv__form" method="get">
          <label>
            <span>Code vom Handy</span>
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              aria-label="Vierstelliger TV-Code"
            />
          </label>
          <button type="submit" className="btn">
            Verbinden
          </button>
        </form>
        <p className="packtv__hint">
          <Link href="/packs">Zur Pack-Seite</Link>
        </p>
      </main>
    );
  }

  return <PackTv code={code} />;
}
