import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import "./fundament.css";
import "./rallye.css";
import "./karten.css";
import "./hausrallye.css";
import "./familieparty.css";
import { NavLinks, TabBar } from "@/components/AppNav";
import AccountMenu from "@/components/AccountMenu";
import InstallHint from "@/components/InstallHint";
import LiveRefresher from "@/components/LiveRefresher";
import HouseLight from "@/components/HouseLight";
import EscapeToConsole from "@/components/shell/EscapeToConsole";
import { getViewer } from "@/lib/auth";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HausBoard",
  description: "Digitaler Haushaltsplan für Nico, Selina und Lukas",
  applicationName: "HausBoard",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "HausBoard",
    statusBarStyle: "black-translucent",
  },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const role = viewer?.role ?? null;
  const adult = viewer?.kind === "family" && viewer.adult;

  return (
    <html lang="de">
      <body className={`${inter.variable} ${interTight.variable}`}>
        <HouseLight />
        <EscapeToConsole />
        <div className="shell">
          <header className="topbar">
            <Link href="/" className="brand">
              <span className="brand__mark" aria-hidden />
              HausBoard
            </Link>
            <div className="topbar__end">
              <NavLinks role={role} adult={adult} />
              <AccountMenu viewer={viewer} />
            </div>
          </header>
          <main>{children}</main>
          <footer className="footer">
            HausBoard · Nico, Selina &amp; Lukas · Aufgaben und Bereiche pflegst du selbst
          </footer>
          <TabBar role={role} />
          <InstallHint />
          <LiveRefresher />
        </div>
      </body>
    </html>
  );
}
