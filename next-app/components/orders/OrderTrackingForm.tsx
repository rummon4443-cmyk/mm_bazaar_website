"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatBDT } from "@/lib/storefront/format";
import type { Database, Json } from "@/lib/supabase/database.types";

type TrackedOrder =
  Database["public"]["Functions"]["track_order_by_phone_and_code"]["Returns"][number];

function readItems(value: Json): Array<{ title: string; qty: number }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || Array.isArray(entry) || typeof entry !== "object") return [];
    const record = entry as { [key: string]: Json | undefined };
    const title =
      typeof record.title === "string"
        ? record.title
        : typeof record.name === "string"
          ? record.name
          : "পণ্য";
    const qty = Number(record.qty ?? 1);
    return [{ title, qty: Number.isFinite(qty) && qty > 0 ? qty : 1 }];
  });
}

function readCourier(value: Json): string | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  const record = value as { [key: string]: Json | undefined };
  const service = typeof record.service === "string" ? record.service : "";
  const trackingId =
    typeof record.trackingId === "string" ? record.trackingId : "";
  return [service, trackingId && `ট্র্যাকিং: ${trackingId}`]
    .filter(Boolean)
    .join(" · ") || null;
}

export function OrderTrackingForm() {
  const [phone, setPhone] = useState("");
  const [orderCode, setOrderCode] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOrder(null);
    setError("");

    const cleanPhone = phone.replace(/\D/g, "");
    const cleanCode = orderCode.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

    if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
      setError("সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর লিখুন।");
      return;
    }
    if (cleanCode.length < 12 || cleanCode.length > 32) {
      setError("অর্ডার কোডের কমপক্ষে ১২টি অক্ষর লিখুন।");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        "track_order_by_phone_and_code",
        { p_phone: cleanPhone, p_order_code: cleanCode }
      );
      if (rpcError) throw rpcError;
      setOrder(data?.[0] ?? null);
      if (!data?.length) {
        setError("এই মোবাইল নম্বর ও অর্ডার কোডে কোনো অর্ডার পাওয়া যায়নি।");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "অর্ডার খুঁজে পাওয়া যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tracking-card">
      <span className="store-eyebrow">ORDER TRACKING</span>
      <h1>আপনার অর্ডার ট্র্যাক করুন</h1>
      <p>অর্ডার করার সময় ব্যবহৃত মোবাইল নম্বর এবং অর্ডার আইডির প্রথম ১২ বা তার বেশি অক্ষর লিখুন।</p>

      <form className="tracking-form" onSubmit={handleSubmit}>
        <label>
          মোবাইল নম্বর
          <input
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="01XXXXXXXXX"
            maxLength={14}
            required
          />
        </label>
        <label>
          অর্ডার কোড
          <input
            autoCapitalize="characters"
            value={orderCode}
            onChange={(event) => setOrderCode(event.target.value)}
            placeholder="অর্ডার আইডির প্রথম ১২ অক্ষর"
            maxLength={32}
            required
          />
        </label>
        {error ? <p className="auth-message auth-error" role="alert">{error}</p> : null}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? "অর্ডার খোঁজা হচ্ছে..." : "অর্ডার খুঁজুন"}
        </button>
      </form>

      {order ? (
        <article className="tracking-result">
          <div className="tracking-result-heading">
            <div>
              <small>ORDER ID</small>
              <strong>#{order.id}</strong>
            </div>
            <span>{order.status}</span>
          </div>
          <div className="tracking-result-total">
            <span>মোট অর্ডার</span>
            <strong>{formatBDT(order.total_amount)}</strong>
          </div>
          <div className="tracking-items">
            <h2>পণ্যসমূহ</h2>
            {readItems(order.items).map((item, index) => (
              <div key={`${item.title}-${index}`}>
                <span>{item.title}</span>
                <strong>× {item.qty}</strong>
              </div>
            ))}
          </div>
          {readCourier(order.courier_info) ? (
            <p className="tracking-courier">{readCourier(order.courier_info)}</p>
          ) : null}
          <small className="tracking-date">
            {order.created_at
              ? new Date(order.created_at).toLocaleString("bn-BD")
              : ""}
          </small>
        </article>
      ) : null}
    </section>
  );
}
