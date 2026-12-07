"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Called by the admin panel after a save so the public site updates immediately
 * (instead of waiting for the 60s refresh). Only works for a signed-in admin.
 */
export async function refreshSite(accessToken: string): Promise<{ ok: boolean }> {
  if (!isSupabaseConfigured || !accessToken) return { ok: false };

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const { data: userData, error } = await supabase.auth.getUser(accessToken);
  if (error || !userData.user) return { ok: false };

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return { ok: false };

  revalidatePath("/");
  return { ok: true };
}
