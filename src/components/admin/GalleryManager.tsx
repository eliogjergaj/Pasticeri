"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { SectionTitle, removeImage, uploadImage } from "./ui";
import type { AdminCtx, GalleryRow } from "./types";

export function GalleryManager({ ctx }: { ctx: AdminCtx }) {
  const { supabase, notify, afterSave } = ctx;
  const [items, setItems] = useState<GalleryRow[] | null>(null);
  const [uploading, setUploading] = useState(0);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("gallery").select("id, image_url, alt, sort_order").order("sort_order").order("created_at");
    if (error) return notify(`Gabim gjatë ngarkimit: ${error.message}`, "error");
    setItems(data as GalleryRow[]);
  }, [supabase, notify]);

  useEffect(() => {
    load();
  }, [load]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files);
    setUploading(list.length);
    let order = (items?.reduce((m, g) => Math.max(m, g.sort_order), 0) ?? 0) + 1;
    let added = 0;
    for (const file of list) {
      try {
        const image_url = await uploadImage(supabase, file, "gallery");
        const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        const { error } = await supabase.from("gallery").insert({ image_url, alt, sort_order: order++ });
        if (error) throw new Error(error.message);
        added++;
      } catch (err) {
        notify(err instanceof Error ? err.message : "Ngarkimi dështoi.", "error");
      }
      setUploading((n) => n - 1);
    }
    await load();
    if (added) await afterSave(added === 1 ? "Fotoja u shtua." : `${added} foto u shtuan.`);
  }

  async function saveAlt(g: GalleryRow, alt: string) {
    if (alt === g.alt) return;
    const { error } = await supabase.from("gallery").update({ alt }).eq("id", g.id);
    if (error) return notify(error.message, "error");
    setItems((prev) => prev?.map((x) => (x.id === g.id ? { ...x, alt } : x)) ?? null);
    await afterSave("Përshkrimi u ruajt.");
  }

  async function move(index: number, dir: -1 | 1) {
    if (!items) return;
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
    setItems(reordered);
    const results = await Promise.all(reordered.map((g, i) => supabase.from("gallery").update({ sort_order: i + 1 }).eq("id", g.id)));
    const failed = results.find((r) => r.error);
    if (failed?.error) return notify(failed.error.message, "error");
    await afterSave("Renditja u ruajt.");
  }

  async function remove(g: GalleryRow) {
    if (!confirm("Të fshihet kjo foto nga galeria?")) return;
    const { error } = await supabase.from("gallery").delete().eq("id", g.id);
    if (error) return notify(error.message, "error");
    await removeImage(supabase, g.image_url).catch(() => undefined);
    await load();
    await afterSave("Fotoja u fshi.");
  }

  return (
    <section>
      <SectionTitle
        title="Galeria"
        text="Fotot e seksionit “Na ndiqni në Instagram”. Rekomandohen 8 foto katrore. Mund të zgjidhni disa foto njëherësh."
        action={
          <label className="btn btn-primary cursor-pointer">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {uploading ? `Duke ngarkuar (${uploading})…` : "Shto foto"}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={uploading > 0}
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        }
      />

      {!items ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-chocolate" />
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-chocolate/20 p-10 text-center text-ink/60">Galeria është bosh.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((g, i) => (
            <li key={g.id} className="overflow-hidden rounded-2xl border border-chocolate/10 bg-white/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.image_url} alt="" className="aspect-square w-full object-cover" />
              <div className="space-y-2 p-3">
                <label className="sr-only" htmlFor={`alt-${g.id}`}>Përshkrimi i fotos</label>
                <input
                  id={`alt-${g.id}`}
                  defaultValue={g.alt}
                  placeholder="Përshkrimi i fotos"
                  onBlur={(e) => saveAlt(g, e.target.value.trim())}
                  className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-espresso hover:border-chocolate/15 focus:border-caramel focus:bg-white focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Majtas" className="grid h-8 w-8 place-items-center rounded-full text-ink/70 hover:bg-beige disabled:opacity-25"><ArrowLeft className="h-4 w-4" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Djathtas" className="grid h-8 w-8 place-items-center rounded-full text-ink/70 hover:bg-beige disabled:opacity-25"><ArrowRight className="h-4 w-4" /></button>
                  </div>
                  <button onClick={() => remove(g)} aria-label="Fshi foton" className="grid h-8 w-8 place-items-center rounded-full text-ink/70 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
