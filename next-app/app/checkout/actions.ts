"use server";
import { createClient } from "@/lib/supabase/server";

export type CheckoutItem = { id: string; qty: number; selectedSize: string; selectedColor: string };
export type CheckoutInput = {
  customerName: string; phone: string; address: string; notes: string;
  zone: "in" | "out"; paymentMethod: "cod" | "bkash" | "nagad";
  trxId: string; couponCode: string; items: CheckoutItem[];
};
export type CheckoutResult = { orderId?: string; accessToken?: string; error?: string };

export async function placeOrderAction(input: CheckoutInput): Promise<CheckoutResult> {
  if (!input || typeof input !== "object") return { error: "Checkout তথ্য সঠিক নয়।" };
  const customerName = typeof input.customerName === "string" ? input.customerName.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.replace(/\s+/g, "") : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const trxId = typeof input.trxId === "string" ? input.trxId.trim().slice(0, 120) : "";
  const couponCode = typeof input.couponCode === "string" ? input.couponCode.trim().toUpperCase().slice(0, 50) : "";

  if (customerName.length < 2 || customerName.length > 120) return { error: "সঠিক নাম লিখুন।" };
  if (!/^01[3-9]\d{8}$/.test(phone)) return { error: "সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন।" };
  if (!address || address.length > 1000) return { error: "সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।" };
  if (notes.length > 1000) return { error: "অর্ডার নোট ১০০০ অক্ষরের মধ্যে রাখুন।" };
  if (input.zone !== "in" && input.zone !== "out") return { error: "ডেলিভারি এলাকা নির্বাচন করুন।" };
  if (!["cod", "bkash", "nagad"].includes(input.paymentMethod)) return { error: "পেমেন্ট পদ্ধতি সঠিক নয়।" };
  if (input.paymentMethod !== "cod" && !trxId) return { error: "অনলাইন পেমেন্টের TrxID লিখুন।" };
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) return { error: "আপনার কার্ট খালি অথবা পণ্যের সংখ্যা সীমা ছাড়িয়েছে।" };

  const items: CheckoutItem[] = [];
  for (const item of input.items) {
    if (!item || typeof item.id !== "string" || !item.id || item.id.length > 128 || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 100) {
      return { error: "কার্টে থাকা পণ্যের তথ্য সঠিক নয়।" };
    }
    items.push({
      id: item.id,
      qty: item.qty,
      selectedSize: typeof item.selectedSize === "string" ? item.selectedSize.slice(0, 80) : "",
      selectedColor: typeof item.selectedColor === "string" ? item.selectedColor.slice(0, 80) : "",
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order_with_guest_token", {
    p_customer_name: customerName,
    p_phone: phone,
    p_address: address,
    p_notes: notes,
    p_delivery_zone: input.zone,
    p_delivery_charge: 0,
    p_tax: 0,
    p_payment_method: input.paymentMethod,
    p_trx_id: trxId,
    p_coupon_code: couponCode,
    p_items: items as unknown as import("@/lib/supabase/database.types").Json,
  });

  if (error) return { error: error.message || "অর্ডার তৈরি করা যায়নি।" };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "অর্ডারের নিশ্চিতকরণ পাওয়া যায়নি। সাপোর্টে যোগাযোগ করুন।" };
  const result = data as Record<string, unknown>;
  if (typeof result.order_id !== "string") return { error: "অর্ডারের নম্বর পাওয়া যায়নি।" };
  return {
    orderId: result.order_id,
    accessToken: typeof result.access_token === "string" ? result.access_token : undefined,
  };
}
