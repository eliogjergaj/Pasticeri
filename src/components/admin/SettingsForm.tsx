"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Field, SectionTitle } from "./ui";
import type { AdminCtx } from "./types";

type Hours = { days: string; hours: string };
type Row = {
  phone: string | null;
  whatsapp: string | null;
  street_address: string | null;
  opening_hours: Hours[] | null;
  maps_url: string | null;
};

export function SettingsForm({ ctx }: { ctx: AdminCtx }) {
  const { supabase, notify, afterSave } = ctx;
  const [row, setRow] = useState<Row | null>(null);
  const [hours, setHours] = useState<Hours[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("settings")
      .select("phone, whatsapp, street_address, opening_hours, maps_url")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return notify(`Gabim gjatë ngarkimit: ${error.message}`, "error");
        const r = (data as Row | null) ?? { phone: null, whatsapp: null, street_address: null, opening_hours: [], maps_url: null };
        setRow(r);
        setHours(r.opening_hours?.length ? r.opening_hours : []);
      });
  }, [supabase, notify]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const text = (k: string) => String(d.get(k) ?? "").trim() || null;
    const whatsapp = text("whatsapp")?.replace(/\D/g, "") || null;
    const maps_url = text("maps_url");
    if (maps_url && !/^https?:\/\//.test(maps_url)) return notify("Linku i hartës duhet të fillojë me https://", "error");

    setBusy(true);
    const { error } = await supabase.from("settings").upsert({
      id: 1,
      phone: text("phone"),
      whatsapp,
      street_address: text("street_address"),
      maps_url,
      opening_hours: hours.filter((h) => h.days.trim() && h.hours.trim()),
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) return notify(error.message, "error");
    await afterSave("Informacioni u ruajt.");
  }

  if (!row) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-chocolate" />;

  return (
    <section>
      <SectionTitle title="Informacioni" text="Kontaktet dhe oraret që shfaqen në faqe. Fushat bosh nuk shfaqen." />

      <form onSubmit={onSubmit} className="max-w-2xl space-y-8">
        <div className="space-y-5 rounded-2xl border border-chocolate/10 bg-white/70 p-6">
          <h2 className="text-2xl">Kontakti</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Telefoni" htmlFor="phone" hint="Shfaqet te Kontakti">
              <input id="phone" name="phone" type="tel" defaultValue={row.phone ?? ""} placeholder="+355 6X XXX XXXX" className="admin-input" />
            </Field>
            <Field label="WhatsApp" htmlFor="whatsapp" hint="Me prefiks shteti, p.sh. 3556XXXXXXXX. Kur plotësohet, butonat “Porosit” hapin WhatsApp.">
              <input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={row.whatsapp ?? ""} placeholder="3556XXXXXXXX" className="admin-input" />
            </Field>
          </div>
        </div>

        <div className="space-y-5 rounded-2xl border border-chocolate/10 bg-white/70 p-6">
          <h2 className="text-2xl">Vendndodhja</h2>
          <Field label="Adresa" htmlFor="street_address" hint="Harta në faqe e përdor këtë adresë">
            <input id="street_address" name="street_address" defaultValue={row.street_address ?? ""} placeholder="Rruga …, Sukth" className="admin-input" />
          </Field>
          <Field label="Linku i Google Maps" htmlFor="maps_url" hint="Google Maps → Share → Copy link">
            <input id="maps_url" name="maps_url" type="url" defaultValue={row.maps_url ?? ""} placeholder="https://maps.app.goo.gl/…" className="admin-input" />
          </Field>
        </div>

        <div className="space-y-4 rounded-2xl border border-chocolate/10 bg-white/70 p-6">
          <h2 className="text-2xl">Orari</h2>
          {hours.length === 0 && <p className="text-sm text-ink/60">Pa orar, faqja shfaq “Për oraret e hapjes, na shkruani në Instagram”.</p>}
          {hours.map((h, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor={`days-${i}`} className="sr-only">Ditët</label>
                <input id={`days-${i}`} value={h.days} onChange={(e) => setHours((hs) => hs.map((x, j) => (j === i ? { ...x, days: e.target.value } : x)))} placeholder="E Hënë – E Shtunë" className="admin-input" />
              </div>
              <div className="w-40">
                <label htmlFor={`hours-${i}`} className="sr-only">Orët</label>
                <input id={`hours-${i}`} value={h.hours} onChange={(e) => setHours((hs) => hs.map((x, j) => (j === i ? { ...x, hours: e.target.value } : x)))} placeholder="07:00 – 22:00" className="admin-input" />
              </div>
              <button type="button" onClick={() => setHours((hs) => hs.filter((_, j) => j !== i))} aria-label="Hiq rreshtin" className="mb-1 grid h-10 w-10 place-items-center rounded-full text-ink/60 hover:bg-red-50 hover:text-red-700">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setHours((hs) => [...hs, { days: "", hours: "" }])} className="inline-flex items-center gap-2 text-sm font-semibold text-chocolate">
            <Plus className="h-4 w-4" /> Shto rresht
          </button>
        </div>

        <button type="submit" disabled={busy} className="btn btn-primary disabled:opacity-60">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Ruaj ndryshimet
        </button>
      </form>
    </section>
  );
}
