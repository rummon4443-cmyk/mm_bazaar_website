"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
const STORAGE_KEY = "mmb_web_wishlist_v1";
type WishlistContextValue = { ids: string[]; hydrated: boolean; has: (id: string) => boolean; toggle: (id: string) => void; remove: (id: string) => void; clear: () => void };
const WishlistContext = createContext<WishlistContextValue | null>(null);
function readWishlist(): string[] {
  try { const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0))] : []; } catch { return []; }
}
export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {\n    // Hydrate browser-only storage after the initial server/client render.\n    // eslint-disable-next-line react-hooks/set-state-in-effect\n    setIds(readWishlist());\n    setHydrated(true);\n  }, []);
  useEffect(() => { if (!hydrated) return; try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* memory fallback */ } }, [ids, hydrated]);
  const has = useCallback((id: string) => ids.includes(id), [ids]);
  const toggle = useCallback((id: string) => setIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]), []);
  const remove = useCallback((id: string) => setIds((current) => current.filter((item) => item !== id)), []);
  const clear = useCallback(() => setIds([]), []);
  const value = useMemo(() => ({ ids, hydrated, has, toggle, remove, clear }), [ids, hydrated, has, toggle, remove, clear]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
export function useWishlist() { const value = useContext(WishlistContext); if (!value) throw new Error("useWishlist must be used inside WishlistProvider"); return value; }
