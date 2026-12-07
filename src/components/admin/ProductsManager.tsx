"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Field, SectionTitle, removeImage, uploadImage } from "./ui";
import type { AdminCtx, ProductRow } from "./types";

const CATEGORIES = ["Torta", "Ëmbëlsira", "Pastiçeri", "Kekë", "Specialitete", "Evente"];

export function ProductsManager({ ctx }: { ctx: AdminCtx }) {
  const { supabase, notify, afterSave } = ctx;
  const [items, setItems] = useState<ProductRow[] | null>(null);
  const [editing, setEditing] = useState<ProductRow | "new" | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, category, description, price, image_url, image_alt, sort_order, visible")
      .order("sort_order")
      .order("created_at");
    if (error) return notify(`Gabim gjatë ngarkimit: ${error.message}`, "error");
    setItems(data as ProductRow[]);
  }, [supabase, notify]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleVisible(p: ProductRow) {
    const { error } = await supabase.from("products").update({ visible: !p.visible }).eq("id", p.id);
    if (error) return notify(error.message, "error");
    await load();
    await afterSave(p.visible ? "Produkti u fsheh nga faqja." : "Produkti u shfaq në faqe.");
  }

  async function move(index: number, dir: -1 | 1) {
    if (!items) return;
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
    setItems(reordered);
    const results = await Promise.all(
      reordered.map((p, i) => supabase.from("products").update({ sort_order: i + 1 }).eq("id", p.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) return notify(failed.error.message, "error");
    await afterSave("Renditja u ruajt.");
  }

  async function remove(p: ProductRow) {
    if (!confirm(`Të fshihet "${p.name}"? Ky veprim nuk kthehet pas.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) return notify(error.message, "error");
    await removeImage(supabase, p.image_url).catch(() => undefined);
    await load();
    await afterSave("Produkti u fshi.");
  }

  return (
    <section>
      <SectionTitle
        title="Produktet"
        text="Këto shfaqen te seksioni “Specialitetet tona”. Përdorni shigjetat për renditjen dhe syrin për t'i fshehur pa i fshirë."
        action={
          <button onClick={() => setEditing("new")} className="btn btn-primary">
            <Plus className="h-4 w-4" /> Shto produkt
          </button>
        }
      />

      {!items ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-chocolate" />
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-chocolate/20 p-10 text-center text-ink/60">
          Ende nuk ka produkte. Shtoni të parin!
        </p>
      ) : (
        <ul className="divide-y divide-chocolate/10 overflow-hidden rounded-2xl border border-chocolate/10 bg-white/70">
          {items.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-4 p-3 sm:p-4 ${p.visible ? "" : "opacity-55"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20" />
              <div className="min-w-0 flex-1">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-caramel-deep">{p.category || "—"}</p>
                <p className="truncate font-serif text-xl text-espresso sm:text-2xl">{p.name}</p>
                <p className="truncate text-sm text-ink/60">
                  {p.price ? `${p.price} · ` : ""}
                  {p.visible ? "Në faqe" : "I fshehur"}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                <IconBtn label="Lart" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="h-4 w-4" /></IconBtn>
                <IconBtn label="Poshtë" onClick={() => move(i, 1)} disabled={i === items.length - 1}><ArrowDown className="h-4 w-4" /></IconBtn>
                <IconBtn label={p.visible ? "Fshihe" : "Shfaqe"} onClick={() => toggleVisible(p)}>
                  {p.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </IconBtn>
                <IconBtn label="Ndrysho" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></IconBtn>
                <IconBtn label="Fshi" onClick={() => remove(p)} danger><Trash2 className="h-4 w-4" /></IconBtn>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ProductEditor
          ctx={ctx}
          product={editing === "new" ? null : editing}
          nextOrder={(items?.reduce((m, p) => Math.max(m, p.sort_order), 0) ?? 0) + 1}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => {
            setEditing(null);
            await load();
            await afterSave(msg);
          }}
        />
      )}
    </section>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-full text-ink/70 transition-colors disabled:opacity-25 ${
        danger ? "hover:bg-red-50 hover:text-red-700" : "hover:bg-beige hover:text-espresso"
      }`}
    >
      {children}
    </button>
  );
}

function ProductEditor({
  ctx,
  product,
  nextOrder,
  onClose,
  onSaved,
}: {
  ctx: AdminCtx;
  product: ProductRow | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { supabase, notify } = ctx;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(product?.image_url ?? null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    dialogRef.current?.querySelector<HTMLInputElement>("input[name=name]")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    if (!file && !product) return notify("Zgjidhni një foto për produktin.", "error");

    setBusy(true);
    try {
      const image_url = file ? await uploadImage(supabase, file, "products") : product!.image_url;
      const row = {
        name: String(d.get("name")).trim(),
        category: String(d.get("category")).trim(),
        description: String(d.get("description")).trim(),
        price: String(d.get("price")).trim() || null,
        image_alt: String(d.get("image_alt")).trim(),
        visible: d.get("visible") === "on",
        image_url,
      };
      const { error } = product
        ? await supabase.from("products").update(row).eq("id", product.id)
        : await supabase.from("products").insert({ ...row, sort_order: nextOrder });
      if (error) throw new Error(error.message);
      // Replace: clean up the old uploaded photo
      if (file && product) await removeImage(supabase, product.image_url).catch(() => undefined);
      await onSaved(product ? "Produkti u përditësua." : "Produkti u shtua.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Diçka shkoi keq.", "error");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="product-editor-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[1.75rem] bg-cream p-6 shadow-2xl sm:rounded-[1.75rem] sm:p-8">
        <div className="flex items-center justify-between">
          <h2 id="product-editor-title" className="text-3xl">{product ? "Ndrysho produktin" : "Produkt i ri"}</h2>
          <button onClick={onClose} disabled={busy} aria-label="Mbyll" className="grid h-10 w-10 place-items-center rounded-full hover:bg-beige"><X className="h-5 w-5" /></button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 grid gap-5 sm:grid-cols-[13rem_1fr]">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-[0.15em] text-ink/70">Foto</span>
            <label className="group relative mt-2 grid aspect-[4/5] cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-chocolate/20 bg-white/60 text-center text-sm text-ink/60 hover:border-caramel">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-2 px-4"><ImagePlus className="h-6 w-6" /> Zgjidh foto</span>
              )}
              {preview && <span className="absolute bottom-2 rounded-full bg-cream/90 px-3 py-1 text-xs font-semibold text-espresso opacity-0 transition-opacity group-hover:opacity-100">Ndrysho foton</span>}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            <p className="mt-1.5 text-xs text-ink/50">JPG/PNG/WEBP, deri 5 MB. Më mirë vertikale (4:5).</p>
          </div>

          <div className="space-y-4">
            <Field label="Emri *" htmlFor="p-name">
              <input id="p-name" name="name" required defaultValue={product?.name} className="admin-input" placeholder="p.sh. Tortë me fistëk" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Kategoria" htmlFor="p-category">
                <input id="p-category" name="category" list="product-categories" defaultValue={product?.category ?? "Torta"} className="admin-input" />
                <datalist id="product-categories">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Çmimi (opsional)" htmlFor="p-price" hint="Bosh = nuk shfaqet">
                <input id="p-price" name="price" defaultValue={product?.price ?? ""} className="admin-input" placeholder="p.sh. 1500 L" />
              </Field>
            </div>
            <Field label="Përshkrimi" htmlFor="p-description">
              <textarea id="p-description" name="description" rows={3} defaultValue={product?.description} className="admin-input resize-none" placeholder="Një fjali e shkurtër për produktin" />
            </Field>
            <Field label="Përshkrimi i fotos" htmlFor="p-alt" hint="Për Google dhe lexuesit e ekranit, p.sh. “Tortë me çokollatë dhe luleshtrydhe”">
              <input id="p-alt" name="image_alt" defaultValue={product?.image_alt} className="admin-input" />
            </Field>
            <label className="flex items-center gap-3 text-sm font-medium text-espresso">
              <input type="checkbox" name="visible" defaultChecked={product?.visible ?? true} className="h-4 w-4 accent-[#513629]" />
              Shfaqe në faqe
            </label>
          </div>

          <div className="flex justify-end gap-3 sm:col-span-2">
            <button type="button" onClick={onClose} disabled={busy} className="btn btn-outline">Anulo</button>
            <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Ruaj
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
