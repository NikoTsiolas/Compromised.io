import type { Metadata, Viewport } from "next";

import { Hydrated } from "@/components/site/hydrated";
import { Theme } from "@/components/site/theme";

import { BRAND } from "@/lib/brand";

import "./globals.css";

export const metadata: Metadata = {
  // The tagline lives in the title now that it has left the masthead (#18).
  title: `${BRAND.name}: ${BRAND.tagline}`,
  description: "A plain-language log of publicly reported security incidents.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class on <html> before hydration, hence the warning suppression.
    <html lang="en" suppressHydrationWarning>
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
