"use server";

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase";

export type OrderItem = { name: string; qty: number };

export type OrderInput = {
  type: "produkt" | "torte";
  customerName: string;
  phone: string;
  items?: OrderItem[];
  pickupDate?: string;
  pickupTime?: string;
  occasion?: string;
  guests?: number | null;
  notes?: string;
  /** Honeypot: real people never fill this hidden field */
  website?: string;
};

export type OrderResult =
  | { ok: true }
  | { ok: false; reason: "not_configured" | "invalid" | "error"; message: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function submitOrder(input: OrderInput): Promise<OrderResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, reason: "not_configured", message: "Porositë online nuk janë aktive ende." };
  }

  // Bots fill every field — pretend success and drop it
  if (clean(input.website, 200)) return { ok: true };

  const type = input.type === "torte" ? "torte" : "produkt";
  const customer_name = clean(input.customerName, 80);
  const phone = clean(input.phone, 25);
  const phoneDigits = phone.replace(/\D/g, "");

  if (customer_name.length < 2) return { ok: false, reason: "invalid", message: "Shkruani emrin tuaj." };
  if (phoneDigits.length < 6 || phoneDigits.length > 15 || !/^[+\d\s()-]+$/.test(phone)) {
    return { ok: false, reason: "invalid", message: "Shkruani një numër telefoni të saktë." };
  }

  const items = (Array.isArray(input.items) ? input.items : [])
    .map((i) => ({ name: clean(i?.name, 120), qty: Math.max(1, Math.min(99, Math.floor(Number(i?.qty) || 0))) }))
    .filter((i) => i.name && i.qty > 0)
    .slice(0, 30);

  if (type === "produkt" && items.length === 0) {
    return { ok: false, reason: "invalid", message: "Zgjidhni të paktën një produkt." };
  }

  const pickupDate = /^\d{4}-\d{2}-\d{2}$/.test(input.pickupDate ?? "") ? input.pickupDate! : null;
  if (pickupDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(`${pickupDate}T00:00:00`) < new Date(today.getTime() - 86_400_000)) {
      return { ok: false, reason: "invalid", message: "Data nuk mund të jetë në të kaluarën." };
    }
  }

  const guests = input.guests ? Math.max(1, Math.min(2000, Math.floor(Number(input.guests)))) : null;

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.from("orders").insert({
    type,
    customer_name,
    phone,
    items,
    pickup_date: pickupDate,
    pickup_time: clean(input.pickupTime, 20) || null,
    occasion: clean(input.occasion, 40) || null,
    guests: Number.isFinite(guests) ? guests : null,
    notes: clean(input.notes, 1000) || null,
  });

  if (error) {
    console.error("[orders] insert failed:", error.message);
    return { ok: false, reason: "error", message: "Porosia nuk u dërgua. Provoni përsëri ose na shkruani në Instagram." };
  }
  return { ok: true };
}
