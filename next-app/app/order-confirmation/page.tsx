import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "অর্ডার নিশ্চিতকরণ", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ id?: string }> };
export default async function OrderConfirmationPage({ searchParams }: Props) {
  const { id } = await searchParams;
  const orderId = typeof id === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(id) ? id : "";
  return <main className="storefront"><div className="store-shell"><section className="cart-empty order-confirmation">
    <span aria-hidden="true">✓</span><h1>আপনার অর্ডার গ্রহণ করা হয়েছে</h1>
    {orderId ? <p>অর্ডার নম্বর: <strong>{orderId}</strong></p> : <p>অর্ডার নিশ্চিতকরণের তথ্য পাওয়া যায়নি।</p>}
    <p>অর্ডারের অবস্থা জানতে আপনার ফোন নম্বর ও অর্ডার কোড দিয়ে ট্র্যাকিং পেজ ব্যবহার করুন।</p>
    <div className="order-confirmation-actions"><Link className="store-primary-link" href="/my-orders/">আমার অর্ডার দেখুন ↗</Link><Link href="/track-order/">ফোন ও কোড দিয়ে ট্র্যাক</Link><Link href="/">কেনাকাটা চালিয়ে যান</Link></div>
  </section></div></main>;
}
