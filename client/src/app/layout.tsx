import type { Metadata } from "next";
import { MotionProvider } from "@/components/common/MotionProvider";
import { TypeRushProvider } from "@/components/app/TypeRushProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "TypeRush — Multiplayer Typing Arena",
  description: "Race friends in real time. Type faster, climb the leaderboard."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <MotionProvider>
          <TypeRushProvider>{children}</TypeRushProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
