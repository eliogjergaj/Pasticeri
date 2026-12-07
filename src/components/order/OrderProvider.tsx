"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Product, Settings } from "@/content/site";
import { OrderModal } from "./OrderModal";

type OrderCtx = { openOrder: (productName?: string) => void };

const Ctx = createContext<OrderCtx | null>(null);

export function useOrder() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useOrder must be used inside <OrderProvider>");
  return ctx;
}

/** Holds the order modal so any "Porosit" button on the page can open it. */
export function OrderProvider({ products, settings, children }: { products: Product[]; settings: Settings; children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; product?: string; key: number }>({ open: false, key: 0 });

  const openOrder = useCallback((product?: string) => {
    setState((s) => ({ open: true, product, key: s.key + 1 }));
  }, []);

  return (
    <Ctx.Provider value={{ openOrder }}>
      {children}
      {state.open && (
        <OrderModal
          key={state.key}
          products={products}
          settings={settings}
          initialProduct={state.product}
          onClose={() => setState((s) => ({ ...s, open: false }))}
        />
      )}
    </Ctx.Provider>
  );
}

export function OrderButton({ product, className, children, ariaLabel }: { product?: string; className?: string; children: ReactNode; ariaLabel?: string }) {
  const { openOrder } = useOrder();
  return (
    <button type="button" onClick={() => openOrder(product)} className={className} aria-label={ariaLabel} aria-haspopup="dialog">
      {children}
    </button>
  );
}
