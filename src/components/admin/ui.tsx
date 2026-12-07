"use client";

import { useEffect } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { IMAGES_BUCKET, storagePathFromUrl } from "@/lib/supabase";

export type ToastState = { message: string; kind: "ok" | "error"; key: number } | null;

export function Toast({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, toast.kind === "error" ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  if (!toast) return null;
  const Icon = toast.kind === "ok" ? CheckCircle2 : AlertCircle;
  return (
    <div
      key={toast.key}
      role={toast.kind === "error" ? "alert" : "status"}
      className={`fixed bottom-5 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full px-5 py-3 text-sm font-medium shadow-xl ${
        toast.kind === "ok" ? "bg-espresso text-cream" : "bg-red-700 text-white"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" /> {toast.message}
    </div>
  );
}

export function SectionTitle({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        {text && <p className="mt-2 max-w-xl text-ink/65">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-semibold uppercase tracking-[0.15em] text-ink/70">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Uploads a photo to the public "images" bucket and returns its public URL. */
export async function uploadImage(supabase: SupabaseClient, file: File, folder: "products" | "gallery") {
  if (!TYPES.includes(file.type)) throw new Error("Lejohen vetëm foto JPG, PNG, WEBP ose AVIF.");
  if (file.size > MAX_BYTES) throw new Error("Fotoja është më e madhe se 5 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(IMAGES_BUCKET).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
  });
  if (error) throw new Error(`Ngarkimi dështoi: ${error.message}`);
  return supabase.storage.from(IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Deletes an uploaded photo (ignores the bundled /images/... files). */
export async function removeImage(supabase: SupabaseClient, url: string) {
  const path = storagePathFromUrl(url);
  if (path) await supabase.storage.from(IMAGES_BUCKET).remove([path]);
}
