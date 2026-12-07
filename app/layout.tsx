import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Daybreak",
  description: "Counting down to graduation, together.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Daybreak", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0c1130",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      {/* Extensions like Grammarly add attributes to <body> before the app loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
