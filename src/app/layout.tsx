import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { site } from "@/content/site";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
  display: "swap",
});

const title = "Pasticeri 7ven — Torta & Ëmbëlsira në Sukth";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: title, template: "%s · Pasticeri 7ven" },
  description: site.description,
  keywords: [
    "Pasticeri 7ven",
    "Pasticeri Seven",
    "Pasticeri në Sukth",
    "Torta në Sukth",
    "Ëmbëlsira në Sukth",
    "Porosi tortash në Sukth",
    "torta ditëlindjeje Sukth",
    "torta dasme Durrës",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "sq_AL",
    url: "/",
    siteName: site.name,
    title,
    description: site.description,
    images: [{ url: "/images/hero-torta-cokollate.jpg", alt: "Pasticeri 7ven — tortë me çokollatë" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: site.description,
    images: ["/images/hero-torta-cokollate.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#F8F3EB",
};


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sq" className={`${cormorant.variable} ${manrope.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-espresso focus:px-5 focus:py-3 focus:text-cream"
        >
          Kalo te përmbajtja
        </a>
        {children}
      </body>
    </html>
  );
}
