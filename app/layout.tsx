import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import "./fundament.css";
import "./familieparty.css";
import "./design-system.css";
import "./design/tokens.css";
import "@/components/ui/hb/hb.css";
// Die Bühnen-Styles gelten für jede angemeldete Route – auch für "/", das
// außerhalb der (shell)-Gruppe liegt. Ein Import im Root-Layout verhindert,
// dass eine Seite ohne ihre CSS-Datei ausgeliefert wird.
import "./(shell)/shell.css";
import AppFrame from "@/components/shell/AppFrame";
import { getViewer } from "@/lib/auth";
import TextFloor from "@/components/shell/TextFloor";
import ZustandProbe from "@/components/ui/ZustandProbe";
import OfflineGate from "@/components/ui/OfflineGate";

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
  const hasTvSession = (await cookies()).has("hausboard_tv");

  return (
    <html lang="de">
      <body className={`${inter.variable} ${interTight.variable}`}>
        <TextFloor />
        <AppFrame viewer={viewer} role={role}>
          {children}
        </AppFrame>
        <ZustandProbe enabled={viewer !== null || hasTvSession} />
        <OfflineGate />
      </body>
    </html>
  );
}
