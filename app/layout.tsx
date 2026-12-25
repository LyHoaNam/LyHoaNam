import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";
import { LanguageProvider } from "@/components/language-provider";
import { education, profile } from "@/content/portfolio";
import { metadataBase, siteDescription, siteTitle, siteUrl } from "@/content/site";

// Downloaded at build time and served from this site. Both include Vietnamese glyphs.
const sans = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: ["400", "600", "900"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin", "vietnamese"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase,
  title: siteTitle,
  description: siteDescription,
  alternates: siteUrl ? { canonical: "/" } : undefined,
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
  openGraph: { type: "profile", siteName: profile.name, title: siteTitle, description: siteDescription, locale: "en_US", url: siteUrl },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9ee",
};

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  description: siteDescription,
  email: `mailto:${profile.email}`,
  url: siteUrl,
  sameAs: [profile.linkedin],
  address: { "@type": "PostalAddress", addressLocality: "Ho Chi Minh City", addressCountry: "VN" },
  alumniOf: { "@type": "CollegeOrUniversity", name: education.school },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
