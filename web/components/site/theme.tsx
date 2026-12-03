"use client";
// next-themes' provider, whose small script sets the theme before first paint. That script runs
// from the server's HTML; when React renders the shell again in the browser (a not-found page, an
// error boundary) it would create the script anew and log "Encountered a script tag". In the
// browser the script is marked as data (text/plain), which React leaves alone; the server's copy
// stays JavaScript and is the one that runs.
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

export function Theme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      scriptProps={{ type: typeof window === "undefined" ? "text/javascript" : "text/plain", suppressHydrationWarning: true }}
    >
      {children}
    </ThemeProvider>
  );
}
