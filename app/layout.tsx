import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import "./fundament.css";
import "./familieparty.css";
import "./design-system.css";
import "./design/tokens.css";
import "@/components/ui/hb/hb.css";
import "@/components/brand/brand.css";
import "@/components/moments/moment.css";
// Die Bühnen-Styles gelten für jede angemeldete Route – auch für "/", das
// außerhalb der (shell)-Gruppe liegt. Ein Import im Root-Layout verhindert,
// dass eine Seite ohne ihre CSS-Datei ausgeliefert wird.
import "./(shell)/shell.css";
import "./handy-welle4.css";
import "./figur-w3.css";
import AppFrame from "@/components/shell/AppFrame";
import HausReaktionBridge from "@/components/haus3d/HausReaktionBridge";
import RouteTags from "@/components/shell/RouteTags";
import { getViewer } from "@/lib/auth";
import TextFloor from "@/components/shell/TextFloor";
import ZustandProbe from "@/components/ui/ZustandProbe";
import OfflineGate from "@/components/ui/OfflineGate";
import FirstVisitWelcome from "@/components/brand/FirstVisitWelcome";
import UpdateHinweis from "@/components/shell/UpdateHinweis";
import NachtModus from "@/components/shell/NachtModus";
import SpracheMarke from "@/components/i18n/SpracheMarke";
import { spracheAusCookieString } from "@/lib/i18n/sprache";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
  preload: false,
});

const siteUrl = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
})();

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "HausBoard",
    template: "%s",
  },
  description: "Digitaler Haushaltsplan für Nico, Selina und Lukas",
  applicationName: "HausBoard",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "HausBoard",
    statusBarStyle: "black-translucent",
    startupImage: [
      {
        url: "/icons/splash-1170x2532.png",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)",
      },
      {
        url: "/icons/splash-1284x2778.png",
        media:
          "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)",
      },
      {
        url: "/icons/splash-1290x2796.png",
        media:
          "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)",
      },
    ],
  },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/brand/hausboard-mark.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "de_DE",
    siteName: "HausBoard",
    title: "HausBoard",
    description: "Aufgaben, Taler und Woche – ruhig an einem Ort.",
    url: "/",
    images: [
      {
        url: "/og/hausboard-og.png",
        width: 1200,
        height: 630,
        alt: "HausBoard – Messingzeichen mit Haus und H auf dunklem Grund",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "HausBoard",
    description: "Aufgaben, Taler und Woche – ruhig an einem Ort.",
    images: ["/og/hausboard-og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const role = viewer?.role ?? null;
  const cookieStore = await cookies();
  const hasTvSession = cookieStore.has("hausboard_tv");
  const sprache = spracheAusCookieString(cookieStore.get("hausboard.sprache")?.value);
  // W16 P4: Nur der Prüfserver setzt HAUSBOARD_TEST_DIALOGE=1; dann pinnt
  // NachtModus den Tag-Look, bis ein Test explizit umschaltet.
  const testModus = process.env.HAUSBOARD_TEST_DIALOGE === "1";

  return (
    <html lang={sprache}>
      <body className={`${inter.variable} ${interTight.variable}`}>
        <SpracheMarke />
        <HausReaktionBridge />
        <RouteTags />
        <TextFloor />
        <div id="hb-app">
          <AppFrame viewer={viewer} role={role}>
            {children}
          </AppFrame>
        </div>
        <FirstVisitWelcome />
        <ZustandProbe enabled={viewer !== null || hasTvSession} />
        <UpdateHinweis />
        <NachtModus testModus={testModus} />
        <OfflineGate />
      </body>
    </html>
  );
}
