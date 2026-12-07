/**
 * ─────────────────────────────────────────────────────────────
 *  PASTICERI 7VEN — CONTENT FILE
 *  All business information and copy live here so they are easy
 *  to update without touching the components.
 *
 *  VERIFIED (from the public Instagram profile, Nov 2026):
 *   - Name: Pasticeri Seven / 7ven, Instagram @pasticeri_seven
 *   - Threads: @pasticeri_seven
 *   - Instagram highlights: "Marim Porosi", "Torta", "Ëmbëlsira",
 *     "☕🥐" (coffee & croissants), "📍"
 *   - Location: Sukth, Albania (given by the owner)
 *
 *  EDITABLE FROM /admin (stored in Supabase):
 *   - Shop settings: phone, WhatsApp, address, opening hours, map link
 *   - Products ("Specialitetet tona") and the Instagram gallery
 *  The defaults below are used when Supabase is not configured or
 *  cannot be reached, so the site never breaks.
 *
 *  Entries marked `sample: true` use a temporary stock photo +
 *  descriptive name. Replace with real 7ven products.
 * ─────────────────────────────────────────────────────────────
 */

export const site = {
  name: "Pasticeri 7ven",
  shortName: "7ven",
  tagline: "Pastiçeri në Sukth",
  description:
    "Pasticeri 7ven në Sukth — torta, ëmbëlsira, pasta dhe porosi për ditëlindje, dasma e evente. Na shkruani për porosinë tuaj.",
  // TODO: set the real domain once the site is deployed
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://pasticeri7ven.al",
  locality: "Sukth",
  country: "Shqipëri",
  countryCode: "AL",

  instagram: {
    handle: "@pasticeri_seven",
    url: "https://www.instagram.com/pasticeri_seven/",
    // Opens a direct message thread with the business on Instagram
    dmUrl: "https://ig.me/m/pasticeri_seven",
  },
  threads: "https://www.threads.com/@pasticeri_seven",
};

/** Shop details editable from /admin. `null` / empty = not confirmed yet (hidden on the site). */
export type Settings = {
  /** e.g. "+355 6X XXX XXXX" */
  phone: string | null;
  /** International format, digits only, e.g. "3556XXXXXXXX" */
  whatsapp: string | null;
  /** e.g. "Rruga ..., Sukth" */
  streetAddress: string | null;
  /** e.g. [{ days: "E Hënë – E Shtunë", hours: "07:00 – 22:00" }] */
  openingHours: { days: string; hours: string }[];
  /** Google Maps link to the exact shop pin. Falls back to a search. */
  mapsUrl: string | null;
};

export const defaultSettings: Settings = {
  phone: null,
  whatsapp: null,
  streetAddress: null,
  openingHours: [],
  mapsUrl: null,
};

export const nav = [
  { label: "Kreu", href: "#kreu" },
  { label: "Produktet", href: "#produktet" },
  { label: "Tortat", href: "#tortat" },
  { label: "Rreth Nesh", href: "#rreth-nesh" },
  { label: "Galeria", href: "#galeria" },
  { label: "Kontakt", href: "#kontakt" },
];

/** Builds the best available order link: WhatsApp if set, otherwise Instagram DM. */
export function orderLink(settings: Settings, message?: string) {
  const wa = settings.whatsapp?.replace(/\D/g, "");
  if (wa) {
    const text = message ? `?text=${encodeURIComponent(message)}` : "";
    return `https://wa.me/${wa}${text}`;
  }
  return site.instagram.dmUrl;
}

export function orderChannelLabel(settings: Settings) {
  return settings.whatsapp ? "WhatsApp" : "Instagram";
}

export function mapsLink(settings: Settings) {
  return (
    settings.mapsUrl ||
    "https://www.google.com/maps/search/?api=1&query=Pasticeri+7ven+Sukth+Albania"
  );
}

export type Img = { src: string; alt: string };

export type Product = Img & {
  id: string;
  name: string;
  category: string;
  text: string;
  price?: string | null;
};

export type GalleryItem = Img & { id: string };

export const hero = {
  title: "Ëmbëlsia që e bën çdo moment të veçantë.",
  text: "Zbuloni shijen, pasionin dhe artin pas çdo krijimi të Pasticeri 7ven.",
  // sample: temporary photography
  image: {
    src: "/images/hero-torta-cokollate.jpg",
    alt: "Tortë me shtresa çokollate, krem dhe qershi të freskëta",
  },
  inset: {
    src: "/images/hero-torta-manaferra.jpg",
    alt: "Tortë e bardhë me kremë, manaferra dhe lule të ëmbla",
  },
};

export const categories: (Img & {
  title: string;
  text: string;
  href: string;
  sample: true;
})[] = [
  {
    title: "Torta",
    text: "Krijime për çdo festë, nga klasiket te dizajnet e personalizuara.",
    href: "#tortat",
    src: "/images/kat-torta.jpg",
    alt: "Tortë e bardhë me fruta të kuqe të freskëta",
    sample: true,
  },
  {
    title: "Ëmbëlsira",
    text: "Ëmbëlsira të përgatitura me kujdes për çdo ditë të javës.",
    href: "#produktet",
    src: "/images/kat-embelsira.jpg",
    alt: "Fetë ëmbëlsire me kakao të spërkatur sipër",
    sample: true,
  },
  {
    title: "Pasta & Pastiçeri",
    text: "Kroasante, pasta dhe shoqëruesit e përsosur për kafen tuaj.",
    href: "#produktet",
    src: "/images/kat-pasticeri.jpg",
    alt: "Kroasante të freskëta të pjekura në tabaka",
    sample: true,
  },
  {
    title: "Kekë",
    text: "Kekë të butë, të vegjël e të mëdhenj, për çdo rast.",
    href: "#produktet",
    src: "/images/kat-keke.jpg",
    alt: "Kekë të vegjël çokollate me krem të bardhë sipër",
    sample: true,
  },
  {
    title: "Specialitete",
    text: "Krijimet tona të veçanta — pyesni për ofertën e ditës.",
    href: "#produktet",
    src: "/images/kat-specialitete.jpg",
    alt: "Makarona me ngjyra pastel të radhitura",
    sample: true,
  },
  {
    title: "Porosi për Evente",
    text: "Ditëlindje, dasma, fejesa e festa — i realizojmë së bashku.",
    href: "#tortat",
    src: "/images/kat-evente.jpg",
    alt: "Tortë festive e dekoruar me ari dhe kone akulloreje",
    sample: true,
  },
];

/**
 * SAMPLE products — names describe the temporary photos only.
 * Replace with real 7ven products (name, photo, optional price).
 * Used only when Supabase is not configured; manage products in /admin.
 */
export const defaultProducts: Product[] = [
  {
    id: "sample-1",
    name: "Tortë me shtresa",
    category: "Torta",
    text: "Shtresa të buta pandispanje me krem, të prera bukur për çdo tryezë.",
    src: "/images/prod-torte-shtresa.jpg",
    alt: "Copa torte me shtresa krem dhe çokollate",
  },
  {
    id: "sample-2",
    name: "Fetë torte me fruta",
    category: "Ëmbëlsira",
    text: "Krem i lehtë dhe fruta të kuqe — një fetë freskie.",
    src: "/images/prod-fete-torte.jpg",
    alt: "Fetë torte me krem dhe mjedra të freskëta",
  },
  {
    id: "sample-3",
    name: "Tortë me makarona",
    category: "Torta",
    text: "Dizajn i butë në rozë me makarona dhe detaje të ëmbla.",
    src: "/images/prod-torte-makarona.jpg",
    alt: "Tortë rozë e dekoruar me makarona dhe glazurë",
  },
  {
    id: "sample-4",
    name: "Tortë çokollate",
    category: "Torta",
    text: "Për adhuruesit e çokollatës — e pasur, e butë dhe elegante.",
    src: "/images/prod-torte-cokollate.jpg",
    alt: "Tortë çokollate me glazurë që rrjedh dhe perla çokollate",
  },
  {
    id: "sample-5",
    name: "Tortë me biskota",
    category: "Specialitete",
    text: "Krem i bardhë dhe biskota çokollate në çdo kafshatë.",
    src: "/images/prod-torte-oreo.jpg",
    alt: "Tortë e vogël me krem dhe biskota çokollate e mbajtur në dorë",
  },
  {
    id: "sample-6",
    name: "Tarta me fruta",
    category: "Pastiçeri",
    text: "Brumë i shkrifët dhe fruta të freskëta — klasike e përjetshme.",
    src: "/images/prod-tarta-fruta.jpg",
    alt: "Tarta me rrjetë brumi dhe fruta të kuqe",
  },
];

export const about = {
  title: "Pas çdo shijeje, një histori.",
  text: [
    "Te Pasticeri 7ven, çdo krijim është një kombinim i shijes, kujdesit dhe dashurisë për ëmbëlsinë. Synimi ynë është të sjellim momente të veçanta përmes produkteve që përgatiten me pasion.",
    "Nga torta për festat tuaja te ëmbëlsirat e përditshme dhe kroasantet me kafe — ju presim në Sukth.",
  ],
  // Based on the Instagram highlights
  highlights: ["Torta", "Ëmbëlsira", "Kafe & Kroasante", "Marrim porosi"],
  image: {
    src: "/images/rreth-vitrina.jpg",
    alt: "Vitrinë pastiçerie me produkte të freskëta",
  },
};

export const customCakes = {
  title: "Një tortë unike për momentet tuaja më të bukura.",
  text: "Na tregoni për festën tuaj dhe ne do të krijojmë një tortë që u përshtatet shijes, temës dhe numrit të të ftuarve.",
  types: [
    { title: "Torta ditëlindjeje", text: "Për të vegjlit dhe të rriturit — me temë, emër e ngjyra sipas dëshirës." },
    { title: "Torta dasme", text: "Elegante, me kate dhe detaje që përshtaten me ditën tuaj." },
    { title: "Torta festash", text: "Fejesa, pagëzime, diplomime e çdo arsye për të festuar." },
    { title: "Dizajn i personalizuar", text: "Keni një ide apo foto? Ne e kthejmë në realitet." },
  ],
  occasions: ["Ditëlindje", "Dasmë", "Fejesë", "Pagëzim", "Diplomim", "Tjetër"],
  images: [
    { src: "/images/porosi-dekorim.jpg", alt: "Dekorimi i një torte me krem duke përdorur qese pastiçerie" },
    { src: "/images/porosi-ditelindje.jpg", alt: "Tortë ditëlindjeje me shumë ngjyra dhe spërkatje" },
    { src: "/images/porosi-festa.jpg", alt: "Tortë festive rozë me kone akulloreje" },
  ],
};

/** SAMPLE gallery — used only when Supabase is not configured; manage in /admin. */
export const defaultGallery: GalleryItem[] = [
  { id: "g1", src: "/images/galeri-1.jpg", alt: "Tortë çokollate me krem të dekoruar" },
  { id: "g2", src: "/images/galeri-2.jpg", alt: "Biskota me copa çokollate në një shportë" },
  { id: "g3", src: "/images/galeri-3.jpg", alt: "Ëmbëlsira në gota me luleshtrydhe" },
  { id: "g4", src: "/images/galeri-4.jpg", alt: "Tarta të vogla me fruta të freskëta" },
  { id: "g5", src: "/images/galeri-5.jpg", alt: "Kroasant i pjekur me sheqer pluhur" },
  { id: "g6", src: "/images/galeri-6.jpg", alt: "Tabaka me pasta dhe kroasante" },
  { id: "g7", src: "/images/galeri-7.jpg", alt: "Kuti me pralina çokollate" },
  { id: "g8", src: "/images/galeri-8.jpg", alt: "Kekë të vegjël me krem rozë" },
];
