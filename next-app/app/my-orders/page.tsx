"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { formatBDT } from "@/lib/storefront/format";

type GuestOrder = { id: string; created_at: string; status: string; total_amount: number; items: unknown; courier_info: unknown };
type OrderEntry = { order: GuestOrder; error?: string };
function readOrderAccess() {
  try {
    const idsValue: unknown = JSON.parse(window.localStorage.getItem("mmb_web_guest_orders_v1") || "[]");
    const tokenValue: unknown = JSON.parse(window.localStorage.getItem("mmb_web_guest_tokens_v1") || "{}");
    const ids = Array.isArray(idsValue) ? [...new Set(idsValue.filter((id): id is string => typeof id === "string"))] : [];
    const tokens = tokenValue && typeof tokenValue === "object" && !Array.isArray(tokenValue) ? tokenValue as Record<string, unknown> : {};
    return ids.map((id) => ({ id, token: typeof tokens[id] === "string" ? tokens[id] as string : "" })).filter((item) => item.token);
  } catch { return []; }
}
function itemNames(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
}
export default function MyOrdersPage() {
  const [entries, setEntries] = useState<OrderEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const access = readOrderAccess();
    const supabase = createPublicClient();
    Promise.all(access.map(async ({ id, token }) => {
      const { data, error } = await supabase.rpc("get_guest_orders_with_token", { p_order_id: id, p_access_token: token });
      if (error || !data?.[0]) return null;
      return { order: data[0] as GuestOrder } satisfies OrderEntry;
    })).then((results) => {
      if (!active) return;
      setEntries(results.filter((entry): entry is OrderEntry => entry !== null).reverse());
      setLoading(false);
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <main className="storefront"><div className="store-shell">
    <header className="store-header"><Link className="store-brand" href="/"><span className="store-brand-mark">MM</span><span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span></Link><nav className="store-nav"><Link href="/track-order/">অর্ডার ট্র্যাক</Link><Link href="/account/">অ্যাকাউন্ট</Link></nav></header>
    <section className="store-section"><div className="store-section-heading"><div><span className="store-eyebrow">ORDER HISTORY</span><h1>আমার অর্ডার</h1></div><span className="store-count">{entries.length}টি অর্ডার</span></div>
      {loading ? <p className="store-empty">অর্ডার লোড হচ্ছে...</p> : null}
      {!loading && !entries.length ? <div className="store-empty"><p>এই ব্রাউজারে কোনো অতিথি অর্ডার পাওয়া যায়নি। Checkout-এর পর পাওয়া অর্ডার অ্যাক্সেস টোকেন এই ডিভাইসে সংরক্ষিত থাকে।</p><Link className="store-primary-link" href="/track-order/">ফোন ও অর্ডার কোড দিয়ে ট্র্যাক করুন ↗</Link></div> : null}
      <div className="guest-order-list">{entries.map(({ order }) => <article className="guest-order-card" key={order.id}><div className="guest-order-heading"><div><strong>অর্ডার #{order.id.slice(0, 8)}</strong><small>{order.created_at ? new Date(order.created_at).toLocaleString("bn-BD") : ""}</small></div><span>{order.status}</span></div><div className="guest-order-items">{itemNames(order.items).map((item, index) => <p key={String(item.id ?? index)}>{String(item.title ?? "পণ্য")} × {String(item.qty ?? 1)}</p>)}</div><strong className="guest-order-total">{formatBDT(order.total_amount)}</strong></article>)}</div>
    </section>
  </div></main>;
}
