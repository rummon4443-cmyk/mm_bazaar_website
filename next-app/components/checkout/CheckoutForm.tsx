"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";
import { placeOrderAction } from "@/app/checkout/actions";
import type { CheckoutInput } from "@/app/checkout/actions";
import { formatBDT } from "@/lib/storefront/format";

type Config = { del_in: number; del_out: number; bkash: string; nagad: string };
type Method = "cod" | "bkash" | "nagad";
export function CheckoutForm({ config, methods }: { config: Config; methods: Method[] }) {
  const router = useRouter();
  const { lines, subtotal, clearCart } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [zone, setZone] = useState<"in" | "out">("in");
  const [method, setMethod] = useState<Method>(methods[0]);
  const [trxId, setTrxId] = useState("");
  const [coupon, setCoupon] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!lines.length) { setError("আপনার কার্ট খালি।"); return; }
    const input: CheckoutInput = {
      customerName: name, phone, address, notes, zone, paymentMethod: method,
      trxId, couponCode: coupon,
      items: lines.map((line) => ({ id: line.product.id, qty: line.qty, selectedSize: line.size, selectedColor: line.color })),
    };
    startTransition(async () => {
      const result = await placeOrderAction(input);
      if (result.error || !result.orderId) { setError(result.error || "অর্ডার তৈরি করা যায়নি।"); return; }
      try {
        const orderIds = JSON.parse(window.localStorage.getItem("mmb_web_guest_orders_v1") || "[]");
        const safeIds = Array.isArray(orderIds) ? orderIds.filter((id): id is string => typeof id === "string") : [];
        window.localStorage.setItem("mmb_web_guest_orders_v1", JSON.stringify([...new Set([...safeIds, result.orderId])].slice(-50)));
        if (result.accessToken) {
          const tokens = JSON.parse(window.localStorage.getItem("mmb_web_guest_tokens_v1") || "{}");
          const safeTokens = tokens && typeof tokens === "object" && !Array.isArray(tokens) ? tokens as Record<string, string> : {};
          window.localStorage.setItem("mmb_web_guest_tokens_v1", JSON.stringify({ ...safeTokens, [result.orderId]: result.accessToken }));
        }
      } catch {
        setError("অর্ডার তৈরি হয়েছে, কিন্তু এই ব্রাউজারে অর্ডার তথ্য সংরক্ষণ করা যায়নি। অর্ডার নম্বর: " + result.orderId);
        clearCart();
        return;
      }
      clearCart();
      router.push(`/order-confirmation/?id=${encodeURIComponent(result.orderId)}`);
    });
  }

  if (!lines.length) return <div className="cart-empty"><h2>কার্ট খালি</h2><p>Checkout করতে আগে পণ্য যোগ করুন।</p><Link className="store-primary-link" href="/">পণ্য দেখুন ↗</Link></div>;

  return <div className="checkout-layout">
    <form className="checkout-form" onSubmit={submit}>
      <label>আপনার নাম<input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label>মোবাইল নম্বর<input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="numeric" maxLength={11} placeholder="01XXXXXXXXX" autoComplete="tel" /></label>
      <label>ডেলিভারি ঠিকানা<textarea value={address} onChange={(e) => setAddress(e.target.value)} required maxLength={1000} rows={3} autoComplete="street-address" /></label>
      <label>অর্ডার নোট (ঐচ্ছিক)<textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2} /></label>
      <fieldset><legend>ডেলিভারি এলাকা</legend><div className="checkout-choice-row">
        <label><input type="radio" name="zone" checked={zone === "in"} onChange={() => setZone("in")} /> ঢাকা শহরের ভিতরে ({formatBDT(config.del_in)})</label>
        <label><input type="radio" name="zone" checked={zone === "out"} onChange={() => setZone("out")} /> ঢাকার বাইরে ({formatBDT(config.del_out)})</label>
      </div></fieldset>
      <fieldset><legend>পেমেন্ট পদ্ধতি</legend><div className="checkout-choice-row">
        {methods.map((item) => <label key={item}><input type="radio" name="payment" checked={method === item} onChange={() => setMethod(item)} /> {item === "cod" ? "ক্যাশ অন ডেলিভারি" : item === "bkash" ? "বিকাশ" : "নগদ"}</label>)}
      </div></fieldset>
      {method !== "cod" ? <div className="checkout-payment-note"><p>{method === "bkash" ? "বিকাশ" : "নগদ"} নম্বর: <strong>{method === "bkash" ? config.bkash : config.nagad}</strong></p><label>পেমেন্ট TrxID<input value={trxId} onChange={(e) => setTrxId(e.target.value)} required maxLength={120} /></label></div> : null}
      <label>কুপন কোড (ঐচ্ছিক)<input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} maxLength={50} /></label>
      {error ? <p className="checkout-error" role="alert">{error}</p> : null}
      <button className="store-primary-link checkout-submit" type="submit" disabled={pending}>{pending ? "অর্ডার তৈরি হচ্ছে..." : "অর্ডার কনফার্ম করুন"}</button>
    </form>
    <aside className="cart-summary"><span className="store-eyebrow">ORDER SUMMARY</span><h2>আপনার অর্ডার</h2>
      {lines.map((line) => <div key={line.key}><span>{line.product.title} × {line.qty}</span><strong>{formatBDT(line.product.price * line.qty)}</strong></div>)}
      <div className="checkout-subtotal"><span>সাবটোটাল (আনুমানিক)</span><strong>{formatBDT(subtotal)}</strong></div>
      <p>চূড়ান্ত মূল্য সার্ভার/ডেটাবেস পণ্যের বর্তমান দাম, স্টক, কুপন, ট্যাক্স ও ডেলিভারি চার্জ দিয়ে পুনরায় হিসাব করবে।</p>
    </aside>
  </div>;
}
