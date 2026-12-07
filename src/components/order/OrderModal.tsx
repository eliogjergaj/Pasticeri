"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { CheckCircle2, Loader2, Minus, Plus, X } from "lucide-react";
import { orderLink, site, type Product, type Settings } from "@/content/site";
import { submitOrder } from "@/app/actions/orders";
import { InstagramIcon } from "../ui/icons";

type Props = {
  products: Product[];
  settings: Settings;
  initialProduct?: string;
  onClose: () => void;
};

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function OrderModal({ products, settings, initialProduct, onClose }: Props) {
  const [qty, setQty] = useState<Record<string, number>>(() => (initialProduct ? { [initialProduct]: 1 } : {}));
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "offline">("idle");
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const total = useMemo(() => Object.values(qty).reduce((a, b) => a + b, 0), [qty]);

  // Lock page scroll, close on Escape, keep focus in the dialog
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>("button, input, textarea, select, a[href]");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [onClose]);

  const change = (name: string, delta: number) =>
    setQty((q) => {
      const next = Math.max(0, Math.min(99, (q[name] ?? 0) + delta));
      const copy = { ...q };
      if (next === 0) delete copy[name];
      else copy[name] = next;
      return copy;
    });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (total === 0) return setError("Zgjidhni të paktën një produkt.");
    const d = new FormData(e.currentTarget);
    setStatus("sending");
    const res = await submitOrder({
      type: "produkt",
      items: Object.entries(qty).map(([name, n]) => ({ name, qty: n })),
      customerName: String(d.get("emri") ?? ""),
      phone: String(d.get("telefoni") ?? ""),
      pickupDate: String(d.get("data") ?? ""),
      pickupTime: String(d.get("ora") ?? ""),
      notes: String(d.get("shenime") ?? ""),
      website: String(d.get("website") ?? ""),
    }).catch(() => ({ ok: false as const, reason: "error" as const, message: "Lidhja dështoi. Provoni përsëri." }));

    if (res.ok) return setStatus("done");
    if (res.reason === "not_configured") return setStatus("offline");
    setStatus("idle");
    setError(res.message);
  }

  const field =
    "mt-1.5 w-full rounded-xl border border-chocolate/15 bg-white px-4 py-3 text-[0.95rem] text-espresso placeholder:text-ink/40 focus:border-caramel focus:outline-none";
  const label = "text-xs font-semibold uppercase tracking-[0.15em] text-ink/70";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-espresso/55 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && status !== "sending" && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-title"
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.75rem] bg-cream shadow-2xl sm:rounded-[1.75rem]"
      >
        <div className="flex items-center justify-between border-b border-chocolate/10 px-6 py-4 sm:px-8">
          <h2 id="order-title" className="text-3xl">{status === "done" ? "Faleminderit!" : "Porosit"}</h2>
          <button ref={closeRef} onClick={onClose} aria-label="Mbyll" className="grid h-10 w-10 place-items-center rounded-full hover:bg-beige">
            <X className="h-5 w-5" />
          </button>
        </div>

        {status === "done" ? (
          <div className="flex flex-col items-center px-8 py-14 text-center">
            <CheckCircle2 className="h-14 w-14 text-chocolate" strokeWidth={1.4} />
            <p className="mt-5 font-serif text-3xl text-espresso">Porosia u dërgua.</p>
            <p className="mt-3 max-w-sm text-ink/70">Do t&apos;ju kontaktojmë në telefon për ta konfirmuar. Ju faleminderit që zgjodhët {site.name}!</p>
            <button onClick={onClose} className="btn btn-primary mt-8">Mbyll</button>
          </div>
        ) : status === "offline" ? (
          <div className="flex flex-col items-center px-8 py-14 text-center">
            <p className="font-serif text-2xl text-espresso">Porositë online do të hapen së shpejti.</p>
            <p className="mt-3 max-w-sm text-ink/70">Ndërkohë, na shkruani dhe e përgatisim me kënaqësi.</p>
            <a href={orderLink(settings, "Përshëndetje! Dua të bëj një porosi.")} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-8">
              <InstagramIcon className="h-4 w-4" /> Na shkruani
            </a>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6 sm:px-8">
              {/* Products */}
              <fieldset>
                <legend className={label}>1 · Zgjidhni produktet</legend>
                <ul className="mt-3 divide-y divide-chocolate/10 rounded-2xl border border-chocolate/10 bg-white/70">
                  {products.map((p) => {
                    const n = qty[p.name] ?? 0;
                    return (
                      <li key={p.id} className={`flex items-center gap-3 p-3 transition-colors ${n ? "bg-beige/40" : ""}`}>
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-beige">
                          <Image src={p.src} alt="" fill sizes="56px" className="object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-serif text-lg leading-tight text-espresso">{p.name}</p>
                          <p className="text-xs text-ink/55">{p.price || p.category}</p>
                        </div>
                        <div className="flex items-center gap-1" role="group" aria-label={`Sasia për ${p.name}`}>
                          <button type="button" onClick={() => change(p.name, -1)} disabled={!n} aria-label={`Hiq një ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full border border-chocolate/15 text-espresso disabled:opacity-30">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">{n}</span>
                          <button type="button" onClick={() => change(p.name, 1)} aria-label={`Shto një ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-chocolate text-cream hover:bg-espresso">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>

              {/* When */}
              <fieldset>
                <legend className={label}>2 · Kur e merrni?</legend>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-data" className="text-sm text-ink/70">Data</label>
                    <input id="o-data" name="data" type="date" min={todayISO()} className={field} />
                  </div>
                  <div>
                    <label htmlFor="o-ora" className="text-sm text-ink/70">Ora (afërsisht)</label>
                    <input id="o-ora" name="ora" type="time" className={field} />
                  </div>
                </div>
              </fieldset>

              {/* Contact */}
              <fieldset>
                <legend className={label}>3 · Të dhënat tuaja</legend>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-emri" className="text-sm text-ink/70">Emri *</label>
                    <input id="o-emri" name="emri" required minLength={2} maxLength={80} autoComplete="name" className={field} />
                  </div>
                  <div>
                    <label htmlFor="o-tel" className="text-sm text-ink/70">Telefoni *</label>
                    <input id="o-tel" name="telefoni" type="tel" required autoComplete="tel" placeholder="06X XXX XXXX" className={field} />
                  </div>
                </div>
                <div className="mt-4">
                  <label htmlFor="o-shenime" className="text-sm text-ink/70">Shënime</label>
                  <textarea id="o-shenime" name="shenime" rows={2} maxLength={1000} placeholder="Mbishkrim, alergji, dëshira të veçanta…" className={`${field} resize-none`} />
                </div>
                {/* Honeypot — hidden from people */}
                <div aria-hidden className="sr-only">
                  <label htmlFor="o-website">Website</label>
                  <input id="o-website" name="website" tabIndex={-1} autoComplete="off" />
                </div>
              </fieldset>
            </div>

            <div className="border-t border-chocolate/10 bg-cream px-6 py-4 sm:px-8">
              {error && <p role="alert" className="mb-3 text-sm font-medium text-red-700">{error}</p>}
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-ink/70">
                  {total ? <><strong className="text-espresso">{total}</strong> {total === 1 ? "produkt" : "produkte"}</> : "Asnjë produkt i zgjedhur"}
                </p>
                <button type="submit" disabled={status === "sending"} className="btn btn-primary disabled:opacity-60">
                  {status === "sending" && <Loader2 className="h-4 w-4 animate-spin" />} Dërgo porosinë
                </button>
              </div>
              <p className="mt-2 text-xs text-ink/50">Do t&apos;ju kontaktojmë në telefon për konfirmim dhe çmim.</p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
