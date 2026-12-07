"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Cake, Clock, Loader2, Phone, RefreshCw, ShoppingBag, Trash2, Users } from "lucide-react";
import { WhatsAppIcon } from "../ui/icons";
import { SectionTitle } from "./ui";
import type { AdminCtx } from "./types";

type Status = "e_re" | "ne_pune" | "gati" | "perfunduar" | "anuluar";

export type OrderRow = {
  id: string;
  created_at: string;
  type: "produkt" | "torte";
  customer_name: string;
  phone: string;
  items: { name: string; qty: number }[];
  pickup_date: string | null;
  pickup_time: string | null;
  occasion: string | null;
  guests: number | null;
  notes: string | null;
  status: Status;
  admin_note: string | null;
};

const STATUSES: { id: Status; label: string; cls: string }[] = [
  { id: "e_re", label: "E re", cls: "bg-caramel text-white" },
  { id: "ne_pune", label: "Në punë", cls: "bg-amber-100 text-amber-900" },
  { id: "gati", label: "Gati", cls: "bg-emerald-100 text-emerald-900" },
  { id: "perfunduar", label: "Përfunduar", cls: "bg-chocolate/10 text-chocolate" },
  { id: "anuluar", label: "Anuluar", cls: "bg-red-50 text-red-800" },
];
const statusOf = (s: Status) => STATUSES.find((x) => x.id === s) ?? STATUSES[0];

type Filter = "aktive" | Status | "te_gjitha";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "aktive", label: "Aktive" },
  { id: "e_re", label: "Të reja" },
  { id: "ne_pune", label: "Në punë" },
  { id: "gati", label: "Gati" },
  { id: "perfunduar", label: "Përfunduar" },
  { id: "anuluar", label: "Anuluar" },
  { id: "te_gjitha", label: "Të gjitha" },
];

const dateFmt = new Intl.DateTimeFormat("sq-AL", { weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("sq-AL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Albanian numbers: 069… → 35569… for WhatsApp links. */
function waNumber(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = `355${d.slice(1)}`;
  return d;
}

export function OrdersManager({ ctx, onNewCount }: { ctx: AdminCtx; onNewCount: (n: number) => void }) {
  const { supabase, notify } = ctx;
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("aktive");
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) {
      notify(
        error.code === "42P01" || error.message.includes("orders")
          ? "Tabela e porosive mungon. Ekzekutoni supabase/orders.sql në Supabase."
          : `Gabim: ${error.message}`,
        "error",
      );
      return setOrders([]);
    }
    const rows = data as OrderRow[];
    // Announce orders that arrived since the last load
    if (known.current) {
      const fresh = rows.filter((o) => !known.current!.has(o.id));
      if (fresh.length) notify(fresh.length === 1 ? `Porosi e re nga ${fresh[0].customer_name}!` : `${fresh.length} porosi të reja!`);
    }
    known.current = new Set(rows.map((o) => o.id));
    setOrders(rows);
  }, [supabase, notify]);

  // Initial load + live updates (Supabase Realtime) + a 60s safety refresh
  useEffect(() => {
    load();
    const channel = supabase
      .channel("orders-admin")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    const t = setInterval(load, 60_000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(t);
    };
  }, [supabase, load]);

  const newCount = orders?.filter((o) => o.status === "e_re").length ?? 0;
  useEffect(() => {
    onNewCount(newCount);
    document.title = newCount ? `(${newCount}) Porosi të reja · Admin` : "Admin · Pasticeri 7ven";
  }, [newCount, onNewCount]);

  const visible = useMemo(() => {
    if (!orders) return [];
    if (filter === "te_gjitha") return orders;
    if (filter === "aktive") return orders.filter((o) => o.status === "e_re" || o.status === "ne_pune" || o.status === "gati");
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  async function setStatus(o: OrderRow, status: Status) {
    setOrders((prev) => prev?.map((x) => (x.id === o.id ? { ...x, status } : x)) ?? null);
    const { error } = await supabase.from("orders").update({ status }).eq("id", o.id);
    if (error) {
      notify(error.message, "error");
      return load();
    }
    notify(`Statusi: ${statusOf(status).label}`);
  }

  async function saveNote(o: OrderRow, admin_note: string) {
    if ((o.admin_note ?? "") === admin_note) return;
    const { error } = await supabase.from("orders").update({ admin_note: admin_note || null }).eq("id", o.id);
    if (error) return notify(error.message, "error");
    setOrders((prev) => prev?.map((x) => (x.id === o.id ? { ...x, admin_note } : x)) ?? null);
    notify("Shënimi u ruajt.");
  }

  async function remove(o: OrderRow) {
    if (!confirm(`Të fshihet porosia e ${o.customer_name}?`)) return;
    const { error } = await supabase.from("orders").delete().eq("id", o.id);
    if (error) return notify(error.message, "error");
    known.current?.delete(o.id);
    setOrders((prev) => prev?.filter((x) => x.id !== o.id) ?? null);
    notify("Porosia u fshi.");
  }

  const countFor = (f: Filter) =>
    !orders ? 0 : f === "te_gjitha" ? orders.length : f === "aktive" ? orders.filter((o) => ["e_re", "ne_pune", "gati"].includes(o.status)).length : orders.filter((o) => o.status === f).length;

  return (
    <section>
      <SectionTitle
        title="Porositë"
        text="Porositë nga faqja shfaqen këtu menjëherë. Telefononi klientin për konfirmim dhe ndryshoni statusin."
        action={
          <button onClick={load} className="btn btn-outline">
            <RefreshCw className="h-4 w-4" /> Rifresko
          </button>
        }
      />

      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Filtro porositë">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              filter === f.id ? "bg-chocolate text-cream" : "bg-white/70 text-ink/70 hover:bg-beige"
            }`}
          >
            {f.label} <span className="ml-1 opacity-60">{countFor(f.id)}</span>
          </button>
        ))}
      </div>

      {!orders ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-chocolate" />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-chocolate/20 p-10 text-center text-ink/60">Nuk ka porosi këtu.</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {visible.map((o) => {
            const st = statusOf(o.status);
            return (
              <li key={o.id} className={`rounded-2xl border bg-white/80 p-5 ${o.status === "e_re" ? "border-caramel shadow-[0_0_0_3px_rgba(184,139,100,0.15)]" : "border-chocolate/10"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-caramel-deep">
                      {o.type === "torte" ? <Cake className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                      {o.type === "torte" ? "Tortë me porosi" : "Porosi produktesh"}
                    </p>
                    <p className="mt-1 truncate font-serif text-2xl text-espresso">{o.customer_name}</p>
                    <p className="text-xs text-ink/50">Marrë më {timeFmt.format(new Date(o.created_at))}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-2 rounded-full bg-chocolate px-4 py-2 text-sm font-semibold text-cream hover:bg-espresso">
                    <Phone className="h-4 w-4" /> {o.phone}
                  </a>
                  <a href={`https://wa.me/${waNumber(o.phone)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-chocolate/15 px-4 py-2 text-sm font-semibold text-chocolate hover:bg-beige">
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                </div>

                {o.items.length > 0 && (
                  <ul className="mt-4 space-y-1 rounded-xl bg-cream px-4 py-3">
                    {o.items.map((it, i) => (
                      <li key={i} className="flex justify-between gap-3 text-sm">
                        <span className="text-espresso">{it.name}</span>
                        <span className="font-semibold tabular-nums text-chocolate">× {it.qty}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {o.occasion && (
                    <div className="col-span-2 flex items-center gap-2"><Cake className="h-4 w-4 text-caramel-deep" aria-hidden /><dt className="sr-only">Rasti</dt><dd>{o.occasion}</dd></div>
                  )}
                  {o.pickup_date && (
                    <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-caramel-deep" aria-hidden /><dt className="sr-only">Data</dt><dd className="font-semibold text-espresso">{dateFmt.format(new Date(`${o.pickup_date}T00:00:00`))}</dd></div>
                  )}
                  {o.pickup_time && (
                    <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-caramel-deep" aria-hidden /><dt className="sr-only">Ora</dt><dd>{o.pickup_time}</dd></div>
                  )}
                  {o.guests && (
                    <div className="flex items-center gap-2"><Users className="h-4 w-4 text-caramel-deep" aria-hidden /><dt className="sr-only">Persona</dt><dd>{o.guests} persona</dd></div>
                  )}
                </dl>

                {o.notes && <p className="mt-3 whitespace-pre-line rounded-xl border border-chocolate/10 px-4 py-3 text-sm text-ink/80">“{o.notes}”</p>}

                <div className="mt-4">
                  <label htmlFor={`note-${o.id}`} className="sr-only">Shënim i brendshëm</label>
                  <input
                    id={`note-${o.id}`}
                    defaultValue={o.admin_note ?? ""}
                    onBlur={(e) => saveNote(o, e.target.value.trim())}
                    placeholder="Shënim i brendshëm (p.sh. çmimi, kush e merr)…"
                    className="w-full rounded-lg border border-chocolate/10 bg-white px-3 py-2 text-sm focus:border-caramel focus:outline-none"
                  />
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-chocolate/10 pt-4">
                  <label className="flex items-center gap-2 text-sm text-ink/70">
                    Statusi
                    <select
                      value={o.status}
                      onChange={(e) => setStatus(o, e.target.value as Status)}
                      className="rounded-lg border border-chocolate/15 bg-white px-3 py-2 text-sm font-semibold text-espresso focus:border-caramel focus:outline-none"
                    >
                      {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </label>
                  <button onClick={() => remove(o)} aria-label="Fshi porosinë" className="grid h-9 w-9 place-items-center rounded-full text-ink/60 hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
