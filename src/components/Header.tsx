"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Logo } from "./ui/Logo";
import { InstagramIcon } from "./ui/icons";
import { nav, site } from "@/content/site";
import { useOrder } from "./order/OrderProvider";

export function Header() {
  const { openOrder } = useOrder();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock scroll + close on Escape while the mobile menu is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled || open
          ? "bg-cream/90 shadow-[0_1px_0_rgba(81,54,41,0.08)] backdrop-blur-md"
          : "bg-transparent"
      }`}
    >
      <div className={`container-x flex items-center justify-between transition-all duration-500 ${scrolled ? "h-[4.5rem]" : "h-20 lg:h-24"}`}>
        <a href="#kreu" aria-label="Pasticeri 7ven — kreu" onClick={() => setOpen(false)} className="relative z-10">
          <Logo />
        </a>

        <nav aria-label="Navigimi kryesor" className="hidden lg:block">
          <ul className="flex items-center gap-9">
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="link-underline pb-1 text-[0.82rem] font-medium tracking-wide text-ink/80 transition-colors hover:text-espresso">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openOrder()}
            aria-haspopup="dialog"
            className="btn btn-primary !hidden !px-6 !py-3 sm:!inline-flex"
          >
            Porosit Tani
          </button>
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? "Mbyll menunë" : "Hap menunë"}
            className="relative z-10 grid h-11 w-11 place-items-center rounded-full border border-chocolate/20 text-espresso transition-colors hover:bg-chocolate hover:text-cream lg:hidden"
          >
            {open ? <X className="h-5 w-5" strokeWidth={1.6} /> : <Menu className="h-5 w-5" strokeWidth={1.6} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="menu-mobile"
            role="dialog"
            aria-modal="true"
            aria-label="Menuja"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 top-[4.5rem] h-[calc(100dvh-4.5rem)] overflow-y-auto bg-cream lg:hidden"
          >
            <nav aria-label="Navigimi në celular" className="container-x flex min-h-full flex-col pb-10 pt-8">
              <ul className="space-y-1">
                {nav.map((item, i) => (
                  <motion.li
                    key={item.href}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <a
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-baseline justify-between border-b border-chocolate/10 py-4 font-serif text-4xl text-espresso"
                    >
                      {item.label}
                      <span className="font-sans text-xs text-caramel-deep">0{i + 1}</span>
                    </a>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-auto space-y-4 pt-10">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openOrder();
                  }}
                  aria-haspopup="dialog"
                  className="btn btn-primary w-full"
                >
                  Porosit Tani <ArrowUpRight className="h-4 w-4" />
                </button>
                <a
                  href={site.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 text-sm text-ink/70"
                >
                  <InstagramIcon className="h-4 w-4" /> {site.instagram.handle}
                </a>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
