import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GameBuyGuide — Smart PC Game Directory & Deal Radar",
  description:
    "Curated PC games matched to your exact laptop/PC specs, with live Steam, Epic, and GOG deal scanning, freebie alerts, wishlist, and personal game notes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
