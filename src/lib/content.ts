import "server-only";
import {
  defaultGallery,
  defaultProducts,
  defaultSettings,
  type GalleryItem,
  type Product,
  type Settings,
} from "@/content/site";
import { createServerClient } from "./supabase";

export type SiteContent = {
  settings: Settings;
  products: Product[];
  gallery: GalleryItem[];
  source: "supabase" | "defaults";
};

type SettingsRow = {
  phone: string | null;
  whatsapp: string | null;
  street_address: string | null;
  opening_hours: { days: string; hours: string }[] | null;
  maps_url: string | null;
};
type ProductRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string | null;
  image_url: string;
  image_alt: string;
};
type GalleryRow = { id: string; image_url: string; alt: string };

const empty = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

/**
 * Loads editable content from Supabase. Falls back to the defaults in site.ts
 * when Supabase isn't configured or a query fails, so the site always renders.
 */
export async function getSiteContent(): Promise<SiteContent> {
  const supabase = createServerClient();
  if (!supabase) {
    return { settings: defaultSettings, products: defaultProducts, gallery: defaultGallery, source: "defaults" };
  }

  try {
    const [s, p, g] = await Promise.all([
      supabase.from("settings").select("phone, whatsapp, street_address, opening_hours, maps_url").eq("id", 1).maybeSingle(),
      supabase
        .from("products")
        .select("id, name, category, description, price, image_url, image_alt")
        .eq("visible", true)
        .order("sort_order")
        .order("created_at"),
      supabase.from("gallery").select("id, image_url, alt").order("sort_order").order("created_at"),
    ]);
    if (s.error || p.error || g.error) throw s.error ?? p.error ?? g.error;

    const row = s.data as SettingsRow | null;
    const settings: Settings = row
      ? {
          phone: empty(row.phone),
          whatsapp: empty(row.whatsapp),
          streetAddress: empty(row.street_address),
          openingHours: (row.opening_hours ?? []).filter((h) => h.days?.trim() && h.hours?.trim()),
          mapsUrl: empty(row.maps_url),
        }
      : defaultSettings;

    return {
      settings,
      products: ((p.data ?? []) as ProductRow[]).map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        text: r.description,
        price: empty(r.price),
        src: r.image_url,
        alt: r.image_alt || r.name,
      })),
      gallery: ((g.data ?? []) as GalleryRow[]).map((r) => ({ id: r.id, src: r.image_url, alt: r.alt || "Krijim nga Pasticeri 7ven" })),
      source: "supabase",
    };
  } catch (err) {
    console.error("[content] Supabase unavailable, using defaults:", err);
    return { settings: defaultSettings, products: defaultProducts, gallery: defaultGallery, source: "defaults" };
  }
}
