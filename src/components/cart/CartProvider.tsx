"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

/**
 * Client cart, persisted in localStorage via an external store.
 * Prices/names here are DISPLAY ONLY — the server revalidates everything from
 * the database at checkout and never trusts these values.
 */
export type CartItem = {
  productId: string;
  variantId: string;
  quantity: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  phoneModel: string;
  /** Paise, display only */
  unitPrice: number;
  /** Stock when added, used only to cap the quantity control */
  maxQuantity: number;
};

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  subtotal: number;
  add: (item: CartItem) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "hcs.cart.v1";
const EMPTY: CartItem[] = [];

/* ---- external store (module scope; snapshot identity is stable) ---- */
let cache: CartItem[] | null = null;
const listeners = new Set<() => void>();

function readStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : EMPTY;
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): CartItem[] {
  if (cache === null) cache = readStorage();
  return cache;
}

function commit(next: CartItem[]) {
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode): the cart still works this session.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep multiple tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = readStorage();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerSnapshot = () => EMPTY;
const noopSubscribe = () => () => {};

/* ---- context ---- */
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // false during SSR/hydration, true once the client store is readable.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const add = useCallback((item: CartItem) => {
    const prev = getSnapshot();
    const existing = prev.find((i) => i.variantId === item.variantId);
    if (existing) {
      const quantity = Math.min(existing.quantity + item.quantity, item.maxQuantity);
      commit(
        prev.map((i) =>
          i.variantId === item.variantId
            ? { ...i, quantity, maxQuantity: item.maxQuantity }
            : i,
        ),
      );
    } else {
      commit([
        ...prev,
        { ...item, quantity: Math.min(item.quantity, item.maxQuantity) },
      ]);
    }
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    commit(
      getSnapshot().map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxQuantity)) }
          : i,
      ),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    commit(getSnapshot().filter((i) => i.variantId !== variantId));
  }, []);

  const clear = useCallback(() => commit(EMPTY), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.unitPrice * i.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [items, ready, add, setQuantity, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
