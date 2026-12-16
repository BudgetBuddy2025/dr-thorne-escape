import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import AuthShell from "@/components/AuthShell";

export const metadata: Metadata = {
  title: "Dr. Thorne: Phantom Sector",
  description: "Dr. Thorne: Phantom Sector — AI psychological escape room",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.png",
    apple: "/icons/icon-192x192.png",
  },
  openGraph: {
    images: [{ url: "/logo.png", width: 951, height: 335 }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Dr. Thorne: Phantom Sector",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
      </head>
      <body className="scanlines crt-flicker">
        <AuthProvider>
          <AuthShell>{children}</AuthShell>
        </AuthProvider>
        {/* Link to Sid's other project, in the server-rendered HTML so search engines see it (2026-12-16). */}
        <footer
          style={{
            padding: "28px 16px 22px",
            textAlign: "center",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "11px",
            letterSpacing: "0.12em",
            color: "#444",
          }}
        >
          ALSO BY PHANTOM SECTOR:{" "}
          <a
            href="https://shadow-ladder.phantomsector.com/"
            style={{ color: "#666", textDecoration: "underline" }}
          >
            Shadow Ladder — Total Battle troop stacking calculator
          </a>
        </footer>
      </body>
    </html>
  );
}
