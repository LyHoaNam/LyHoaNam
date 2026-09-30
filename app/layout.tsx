import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ly Hoa Nam — Senior Frontend Engineer",
  description:
    "Portfolio of Ly Hoa Nam, a Senior Frontend Engineer in Ho Chi Minh City specializing in React, Next.js, Vue, Nuxt, frontend architecture, and performance.",
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9ee",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
