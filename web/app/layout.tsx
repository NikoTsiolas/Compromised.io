import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Inter } from "next/font/google";

import { Hydrated } from "@/components/site/hydrated";
import { Theme } from "@/components/site/theme";

import { BRAND } from "@/lib/brand";

import "./globals.css";

// The site's faces since the Home of Figma concept A (2026-12-03): Hanken Grotesk for headlines,
// Inter for everything else, self-hosted by next/font with metric-matched fallbacks.
const head = Hanken_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-qz-head", display: "swap" });
const text = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-qz-text", display: "swap" });

export const metadata: Metadata = {
  // The tagline lives in the title now that it has left the masthead (#18).
  title: `${BRAND.name}: ${BRAND.tagline}`,
  description: "A plain-language log of publicly reported security incidents.",
};

export const viewport: Viewport = {
  themeColor: "#f8f7f5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class on <html> before hydration, hence the warning suppression.
    <html lang="en" suppressHydrationWarning className={`${head.variable} ${text.variable}`}>
      <head>
        {/* Without script, pictures show at once instead of waiting to fade in. */}
        <noscript>
          <style>{`.event-img{opacity:1}`}</style>
        </noscript>
      </head>
      <body className="min-h-dvh">
        <Theme>{children}</Theme>
        <Hydrated />
      </body>
    </html>
  );
}
