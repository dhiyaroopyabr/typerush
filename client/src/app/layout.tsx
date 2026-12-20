import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "TypeRush — Multiplayer Typing Arena",
  description: "Race friends in real time. Type faster, climb the leaderboard."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
