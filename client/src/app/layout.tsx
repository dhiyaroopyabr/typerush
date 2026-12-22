import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/components/common/MotionProvider";
import { TypeRushProvider } from "@/components/app/TypeRushProvider";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap"
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap"
});

export const metadata: Metadata = {
  title: "TypeRush — Multiplayer Typing Arena",
  description: "Race friends in real time. Type faster, climb the leaderboard."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${ibmPlexSans.variable} ${jetbrainsMono.variable}`}>
      <body>
        <MotionProvider>
          <TypeRushProvider>{children}</TypeRushProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
