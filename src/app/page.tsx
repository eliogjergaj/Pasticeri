import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Marquee } from "@/components/Marquee";
import { Categories } from "@/components/Categories";
import { SignatureProducts } from "@/components/SignatureProducts";
import { About } from "@/components/About";
import { CustomCakes } from "@/components/CustomCakes";
import { InstagramGallery } from "@/components/InstagramGallery";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { getSiteContent } from "@/lib/content";
import { OrderProvider } from "@/components/order/OrderProvider";
import { mapsLink, site, type Settings } from "@/content/site";

// Content comes from Supabase; refresh at most every 60s (and instantly after saving in /admin).
export const revalidate = 60;

function localBusinessJsonLd(settings: Settings) {
  return {
    "@context": "https://schema.org",
    "@type": "Bakery",
    name: site.name,
    alternateName: "Pasticeri Seven",
    url: site.url,
    image: `${site.url}/images/hero-torta-cokollate.jpg`,
    description: site.description,
    address: {
      "@type": "PostalAddress",
      addressLocality: site.locality,
      addressCountry: site.countryCode,
      ...(settings.streetAddress ? { streetAddress: settings.streetAddress } : {}),
    },
    hasMap: mapsLink(settings),
    sameAs: [site.instagram.url, site.threads],
    ...(settings.phone ? { telephone: settings.phone } : {}),
    servesCuisine: "Pastiçeri",
  };
}

export default async function Home() {
  const { settings, products, gallery } = await getSiteContent();

  return (
    <OrderProvider products={products} settings={settings}>
      <Header />
      <main id="main">
        <Hero />
        <Marquee />
        <Categories />
        <SignatureProducts products={products} />
        <About />
        <CustomCakes settings={settings} />
        <InstagramGallery gallery={gallery} />
        <Contact settings={settings} />
      </main>
      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd(settings)).replace(/</g, "\\u003c") }}
      />
    </OrderProvider>
  );
}
