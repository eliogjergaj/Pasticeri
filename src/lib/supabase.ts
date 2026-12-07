import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const IMAGES_BUCKET = "images";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Server-side client for public reads (no session). Cached by Next for 60s. */
export function createServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 60 } }),
    },
  });
}

let browserClient: SupabaseClient | null = null;

/** Browser client for the admin panel (keeps the login session). */
export function getBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  browserClient ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return browserClient;
}

/** Returns the storage path for a public URL in our bucket, or null for other URLs (e.g. /images/...). */
export function storagePathFromUrl(url: string) {
  const marker = `/storage/v1/object/public/${IMAGES_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}
