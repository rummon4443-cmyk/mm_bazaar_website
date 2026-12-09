"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

const STORAGE_KEY = "mmb_web_cart_v1";

export type CartProduct = {
  id: string;
  title: string;
  price: number;
  old_price: number | null;
  image_url: string | null;
  stock: number | null;
};

export type CartLine = {
  product: CartProduct;
  qty: number;
  size: string;
  color: string;
};

type CartEntry = CartLine & { key: string };

type CartContextValue = {
  lines: CartEntry[];
  totalQty: number;
  subtotal: number;
  addLine: (product: CartProduct, size?: string, color?: string) => boolean;
  updateQty: (key: string, delta: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(): Record<string, CartLine> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    const result: Record<string, CartLine> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object") continue;
      const line = value as Partial<CartLine>;
      const product = line.product as Partial<CartProduct> | undefined;
      if (
        !product ||
        typeof product.id !== "string" ||
        typeof product.title !== "string" ||
        !Number.isFinite(Number(product.price)) ||
        !Number.isFinite(Number(line.qty)) ||
        Number(line.qty) < 1
      ) {
        continue;
      }

      result[key] = {
        product: {
          id: product.id,
          title: product.title,
          price: Number(product.price),
          old_price: product.old_price == null ? null : Number(product.old_price),
          image_url: typeof product.image_url === "string" ? product.image_url : null,
          stock: product.stock == null ? null : Number(product.stock),
        },
        qty: Math.min(99, Math.floor(Number(line.qty))),
        size: typeof line.size === "string" ? line.size : "",
        color: typeof line.color === "string" ? line.color : "",
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setCart(readStoredCart());
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Keep the in-memory cart usable if browser storage is unavailable.
    }
  }, [cart, hydrated]);

  const addLine = useCallback(
    (product: CartProduct, size = "", color = "") => {
      if (product.stock != null && product.stock < 1) return false;
      const key = `${product.id}|${size}|${color}`;
      let added = false;

      setCart((current) => {
        const existing = current[key];
        const nextQty = (existing?.qty ?? 0) + 1;
        const maximum = product.stock != null && product.stock > 0
          ? product.stock
          : 99;
        if (nextQty > maximum) return current;

        added = true;
        return {
          ...current,
          [key]: {
            product,
            qty: nextQty,
            size,
            color,
          },
        };
      });

      return added;
    },
    []
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setCart((current) => {
      const line = current[key];
      if (!line) return current;

      const nextQty = line.qty + delta;
      if (nextQty < 1) {
        const next = { ...current };
        delete next[key];
        return next;
      }

      const maximum =
        line.product.stock != null && line.product.stock > 0
          ? line.product.stock
          : 99;

      return {
        ...current,
        [key]: { ...line, qty: Math.min(maximum, nextQty) },
      };
    });
  }, []);

  const removeLine = useCallback((key: string) => {
    setCart((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  const value = useMemo(() => {
    const lines = Object.entries(cart).map(([key, line]) => ({ key, ...line }));
    return {
      lines,
      totalQty: lines.reduce((sum, line) => sum + line.qty, 0),
      subtotal: lines.reduce(
        (sum, line) => sum + Number(line.product.price) * line.qty,
        0
      ),
      addLine,
      updateQty,
      removeLine,
      clearCart,
    };
  }, [cart, addLine, updateQty, removeLine, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
