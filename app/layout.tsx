import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";
import { LanguageProvider } from "@/components/language-provider";
import { education, profile, skillAreas } from "@/content/portfolio";
import { metadataBase, siteDescription, siteTitle, siteUrl } from "@/content/site";

// Downloaded at build time and served from this site. Both include Vietnamese glyphs.
const sans = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: ["400", "600", "900"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin", "vietnamese"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase,
  title: siteTitle,
  description: siteDescription,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: siteUrl }],
  creator: profile.name,
  alternates: siteUrl ? { canonical: "/" } : undefined,
  // Lets search results show the large share image and a full-length snippet.
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  manifest: "/manifest.webmanifest",
  openGraph: { type: "profile", firstName: "Nam", lastName: "Ly", username: "LyHoaNam", siteName: profile.name, title: siteTitle, description: siteDescription, locale: "en_US", url: siteUrl },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9ee",
};

// Absolute, so left out (undefined) until the public address is known.
const absolute = (path: string) => siteUrl && `${siteUrl}${path}`;
const id = (name: string) => `${siteUrl ?? ""}/#${name}`;
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": id("website"),
      name: profile.name,
      url: siteUrl,
      inLanguage: ["en", "vi"],
      publisher: { "@id": id("person") },
    },
    {
      "@type": "ProfilePage",
      "@id": id("page"),
      name: siteTitle,
      description: siteDescription,
      url: siteUrl,
      isPartOf: { "@id": id("website") },
      mainEntity: {
        "@type": "Person",
        "@id": id("person"),
        name: profile.name,
        givenName: "Nam",
        familyName: "Ly",
        jobTitle: profile.role,
        description: siteDescription,
        image: absolute("/icons/icon-512.png"),
        email: `mailto:${profile.email}`,
        url: siteUrl,
        sameAs: [profile.linkedin, profile.github, profile.behance],
        knowsAbout: Array.from(new Set(skillAreas.flatMap((area) => area.items))),
        address: { "@type": "PostalAddress", addressLocality: "Ho Chi Minh City", addressCountry: "VN" },
        alumniOf: { "@type": "CollegeOrUniversity", name: education.school },
      },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
