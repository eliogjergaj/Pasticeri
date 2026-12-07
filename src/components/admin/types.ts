import type { SupabaseClient } from "@supabase/supabase-js";

export type AdminCtx = {
  supabase: SupabaseClient;
  notify: (message: string, kind?: "ok" | "error") => void;
  /** Shows a success message and refreshes the public site. */
  afterSave: (message: string) => Promise<void>;
};

export type ProductRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string | null;
  image_url: string;
  image_alt: string;
  sort_order: number;
  visible: boolean;
};

export type GalleryRow = {
  id: string;
  image_url: string;
  alt: string;
  sort_order: number;
};
