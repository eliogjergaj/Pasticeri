"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, Loader2 } from "lucide-react";
import { customCakes, orderChannelLabel, orderLink, type Settings } from "@/content/site";
import { submitOrder } from "@/app/actions/orders";

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/**
 * Custom-cake request. Saved as an order (type "torte") in Supabase, visible in /admin → Porositë.
 * If online orders aren't configured, it offers Instagram/WhatsApp with a ready message instead.
 */
export function CakeRequestForm({ settings }: { settings: Settings }) {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const d = new FormData(form);
    const get = (k: string) => String(d.get(k) ?? "").trim();

    setStatus("sending");
    const res = await submitOrder({
      type: "torte",
      customerName: get("emri"),
      phone: get("telefoni"),
      occasion: get("rasti"),
      pickupDate: get("data"),
      guests: get("persona") ? Number(get("persona")) : null,
      notes: get("pershkrimi"),
      website: get("website"),
    }).catch(() => ({ ok: false as const, reason: "error" as const, message: "Lidhja dështoi. Provoni përsëri." }));

    if (res.ok) {
      form.reset();
      return setStatus("done");
    }
    setStatus("idle");
    if (res.reason === "not_configured") {
      const message = [
        "Përshëndetje Pasticeri 7ven! Dua të porosis një tortë.",
        `• Rasti: ${get("rasti")}`,
        get("data") && `• Data: ${get("data")}`,
        get("persona") && `• Persona: ${get("persona")}`,
        get("pershkrimi") && `• Ideja: ${get("pershkrimi")}`,
        `— ${get("emri")}, ${get("telefoni")}`,
      ]
        .filter(Boolean)
        .join("\n");
      return setFallback(orderLink(settings, message));
    }
    setError(res.message);
  }

  const field =
    "mt-2 w-full rounded-xl border border-chocolate/15 bg-white/70 px-4 py-3.5 text-[0.95rem] text-espresso placeholder:text-ink/40 transition-colors focus:border-caramel focus:bg-white focus:outline-none";
  const label = "text-xs font-semibold uppercase tracking-[0.15em] text-ink/70";

  if (status === "done") {
    return (
      <div className="flex flex-col items-center rounded-[1.75rem] bg-cream p-10 text-center text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)]">
        <CheckCircle2 className="h-14 w-14 text-chocolate" strokeWidth={1.4} />
        <h3 className="mt-5 text-3xl">Kërkesa u dërgua!</h3>
        <p className="mt-3 max-w-xs text-ink/70">Do t&apos;ju kontaktojmë në telefon për detajet, çmimin dhe disponueshmërinë.</p>
        <button onClick={() => setStatus("idle")} className="btn btn-outline mt-8">Kërkesë tjetër</button>
      </div>
    );
  }

  return (
    <div className="rounded-[1.75rem] bg-cream p-7 text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)] sm:p-10">
      <h3 className="text-3xl leading-tight sm:text-4xl">Kërko tortën tënde</h3>
      <p className="mt-3 text-sm leading-relaxed text-ink/65">
        Plotësoni detajet dhe na dërgoni kërkesën. Ne ju kontaktojmë për çmimin dhe disponueshmërinë.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <div>
          <label htmlFor="rasti" className={label}>Rasti</label>
          <select id="rasti" name="rasti" required defaultValue="" className={field}>
            <option value="" disabled>Zgjidhni rastin</option>
            {customCakes.occasions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="data" className={label}>Data</label>
            <input id="data" name="data" type="date" min={todayISO()} className={field} />
          </div>
          <div>
            <label htmlFor="persona" className={label}>Nr. personash</label>
            <input id="persona" name="persona" type="number" min={1} max={2000} inputMode="numeric" placeholder="p.sh. 20" className={field} />
          </div>
        </div>
        <div>
          <label htmlFor="pershkrimi" className={label}>Ideja juaj</label>
          <textarea id="pershkrimi" name="pershkrimi" rows={3} maxLength={1000} placeholder="Shija, ngjyrat, tema, mbishkrimi…" className={`${field} resize-none`} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="emri" className={label}>Emri *</label>
            <input id="emri" name="emri" required minLength={2} maxLength={80} autoComplete="name" placeholder="Emër Mbiemër" className={field} />
          </div>
          <div>
            <label htmlFor="telefoni" className={label}>Telefoni *</label>
            <input id="telefoni" name="telefoni" type="tel" required autoComplete="tel" placeholder="06X XXX XXXX" className={field} />
          </div>
        </div>
        {/* Honeypot — hidden from people */}
        <div aria-hidden className="sr-only">
          <label htmlFor="cake-website">Website</label>
          <input id="cake-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>

        <button type="submit" disabled={status === "sending"} className="btn btn-primary w-full !py-4 disabled:opacity-60">
          {status === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Kërko Tortën Tënde {status !== "sending" && <ArrowUpRight className="h-4 w-4" />}
        </button>

        <div role="status" aria-live="polite" className="min-h-5 text-center text-sm">
          {error && <p className="font-medium text-red-700">{error}</p>}
          {fallback && (
            <p className="text-chocolate">
              Porositë online nuk janë aktive ende.{" "}
              <a href={fallback} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                Dërgojeni në {orderChannelLabel(settings)}
              </a>
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
