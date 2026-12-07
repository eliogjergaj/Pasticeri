"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ClipboardList, ExternalLink, Image as ImageIcon, LogOut, Loader2, Settings as SettingsIcon, ShoppingBag } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase";
import { refreshSite } from "@/app/admin/actions";
import { Logo } from "../ui/Logo";
import { SettingsForm } from "./SettingsForm";
import { ProductsManager } from "./ProductsManager";
import { GalleryManager } from "./GalleryManager";
import { OrdersManager } from "./OrdersManager";
import { Toast, type ToastState } from "./ui";
import type { AdminCtx } from "./types";

type Tab = "porosite" | "produktet" | "galeria" | "informacioni";

const tabs: { id: Tab; label: string; icon: typeof ShoppingBag }[] = [
  { id: "porosite", label: "Porositë", icon: ClipboardList },
  { id: "produktet", label: "Produktet", icon: ShoppingBag },
  { id: "galeria", label: "Galeria", icon: ImageIcon },
  { id: "informacioni", label: "Informacioni", icon: SettingsIcon },
];

export function AdminApp() {
  const supabase = getBrowserClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("porosite");
  const [newOrders, setNewOrders] = useState(0);
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    if (!supabase) return setLoading(false);
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  // Check the signed-in user is listed in the admins table
  useEffect(() => {
    if (!supabase || !session) return setIsAdmin(null);
    supabase.rpc("is_admin").then(({ data, error }) => setIsAdmin(!error && data === true));
  }, [supabase, session]);

  const notify = useCallback((message: string, kind: "ok" | "error" = "ok") => {
    setToast({ message, kind, key: Date.now() });
  }, []);

  const afterSave = useCallback(
    async (message: string) => {
      notify(message);
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      if (data.session) await refreshSite(data.session.access_token).catch(() => undefined);
    },
    [supabase, notify],
  );

  if (!supabase) return <NotConfigured />;
  if (loading) return <FullScreen><Loader2 className="h-6 w-6 animate-spin text-chocolate" /></FullScreen>;
  if (!session) return <Login onError={(m) => notify(m, "error")} toast={toast} onToastDone={() => setToast(null)} />;

  if (isAdmin === null) return <FullScreen><Loader2 className="h-6 w-6 animate-spin text-chocolate" /></FullScreen>;
  if (!isAdmin) {
    return (
      <FullScreen>
        <div className="max-w-md text-center">
          <h1 className="text-4xl">Nuk keni akses</h1>
          <p className="mt-3 text-ink/70">
            Llogaria <strong>{session.user.email}</strong> nuk është administratore. Shtojeni te tabela
            <code className="mx-1 rounded bg-beige px-1.5 py-0.5 text-sm">admins</code> në Supabase.
          </p>
          <button onClick={() => supabase.auth.signOut()} className="btn btn-outline mt-8">Dil</button>
        </div>
      </FullScreen>
    );
  }

  const ctx: AdminCtx = { supabase, notify, afterSave };

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-40 border-b border-chocolate/10 bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo className="scale-[0.8] origin-left" />
            <span className="rounded-full bg-chocolate px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-widest text-cream">Admin</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <a href="/" target="_blank" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-ink/70 hover:bg-beige hover:text-espresso">
              <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">Shiko faqen</span>
            </a>
            <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-ink/70 hover:bg-beige hover:text-espresso">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Dil</span>
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Seksionet e adminit">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                tab === t.id ? "border-chocolate text-espresso" : "border-transparent text-ink/55 hover:text-espresso"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
              {t.id === "porosite" && newOrders > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-caramel px-1.5 text-[0.7rem] font-bold text-white">{newOrders}</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Orders stay mounted so new-order alerts keep working on other tabs */}
        <div hidden={tab !== "porosite"}>
          <OrdersManager ctx={ctx} onNewCount={setNewOrders} />
        </div>
        {tab === "produktet" && <ProductsManager ctx={ctx} />}
        {tab === "galeria" && <GalleryManager ctx={ctx} />}
        {tab === "informacioni" && <SettingsForm ctx={ctx} />}
      </main>

      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-dvh place-items-center bg-cream px-4">{children}</div>;
}

function NotConfigured() {
  return (
    <FullScreen>
      <div className="max-w-lg rounded-3xl bg-white/70 p-8 text-center shadow-sm">
        <h1 className="text-4xl">Supabase nuk është lidhur</h1>
        <p className="mt-4 leading-relaxed text-ink/70">
          Krijoni skedarin <code className="rounded bg-beige px-1.5 py-0.5 text-sm">.env.local</code> me
          <code className="mx-1 rounded bg-beige px-1.5 py-0.5 text-sm">NEXT_PUBLIC_SUPABASE_URL</code> dhe
          <code className="mx-1 rounded bg-beige px-1.5 py-0.5 text-sm">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, pastaj rinisni serverin (në prodhim: <code className="rounded bg-beige px-1.5 py-0.5 text-sm">npm run build</code> përsëri).
          Shihni README.md për hapat.
        </p>
      </div>
    </FullScreen>
  );
}

function Login({ onError, toast, onToastDone }: { onError: (m: string) => void; toast: ToastState; onToastDone: () => void }) {
  const supabase = getBrowserClient()!;
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(d.get("email")),
      password: String(d.get("password")),
    });
    setBusy(false);
    if (error) onError(error.message === "Invalid login credentials" ? "Email ose fjalëkalim i gabuar." : error.message);
  }

  return (
    <FullScreen>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <form onSubmit={onSubmit} className="rounded-[1.75rem] bg-white/80 p-8 shadow-[0_30px_60px_-30px_rgba(41,32,28,0.35)]">
          <h1 className="text-3xl">Hyr në admin</h1>
          <label htmlFor="email" className="mt-6 block text-xs font-semibold uppercase tracking-[0.15em] text-ink/70">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="admin-input" />
          <label htmlFor="password" className="mt-4 block text-xs font-semibold uppercase tracking-[0.15em] text-ink/70">Fjalëkalimi</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="admin-input" />
          <button type="submit" disabled={busy} className="btn btn-primary mt-7 w-full disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Hyr
          </button>
        </form>
      </div>
      <Toast toast={toast} onDone={onToastDone} />
    </FullScreen>
  );
}
