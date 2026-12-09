import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/public";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

type StoreConfig = { del_in: number; del_out: number; bkash: string; nagad: string; cod_on: boolean; bkash_on: boolean; nagad_on: boolean; maintenance: boolean };
function readConfig(value: unknown): StoreConfig {
  const data = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const number = (key: string, fallback: number) => typeof data[key] === "number" && Number.isFinite(data[key]) ? data[key] as number : fallback;
  const string = (key: string) => typeof data[key] === "string" ? data[key] as string : "";
  const bool = (key: string, fallback: boolean) => typeof data[key] === "boolean" ? data[key] as boolean : fallback;
  return { del_in: number("del_in", 60), del_out: number("del_out", 120), bkash: string("bkash"), nagad: string("nagad"), cod_on: bool("cod_on", true), bkash_on: bool("bkash_on", true), nagad_on: bool("nagad_on", true), maintenance: bool("maintenance", false) };
}

export default async function CheckoutPage() {
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("settings").select("data").eq("id", "global_config").maybeSingle();
  if (error) throw new Error("Checkout সেটিংস লোড করা যায়নি।");
  const config = readConfig(data?.data);
  if (config.maintenance) return <main className="storefront"><div className="store-shell"><p className="store-empty">দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে। পরে আবার চেষ্টা করুন।</p><Link href="/cart/">কার্টে ফিরে যান</Link></div></main>;
  const methods = [config.cod_on ? "cod" : null, config.bkash_on && config.bkash ? "bkash" : null, config.nagad_on && config.nagad ? "nagad" : null].filter((value): value is "cod" | "bkash" | "nagad" => value !== null);
  if (!methods.length) return <main className="storefront"><div className="store-shell"><p className="store-empty">এই মুহূর্তে কোনো পেমেন্ট পদ্ধতি চালু নেই।</p><Link href="/cart/">কার্টে ফিরে যান</Link></div></main>;
  return <main className="storefront"><div className="store-shell">
    <header className="store-header"><Link className="store-brand" href="/"><span className="store-brand-mark">MM</span><span><strong>MM BAZAAR</strong><small>নিরাপদ Checkout</small></span></Link><nav className="store-nav"><Link href="/cart/">কার্টে ফিরে যান</Link></nav></header>
    <section className="store-section checkout-page"><span className="store-eyebrow">SECURE CHECKOUT</span><h1>ডেলিভারি ও পেমেন্ট তথ্য</h1><p className="checkout-intro">চূড়ান্ত দাম, স্টক, কুপন ও ডেলিভারি চার্জ Supabase-এর trusted order function পুনরায় যাচাই করবে।</p>
      <CheckoutForm config={config} methods={methods} />
    </section>
  </div></main>;
}
