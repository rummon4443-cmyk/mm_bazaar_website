import type { Metadata } from "next";
import Link from "next/link";
import { OrderTrackingForm } from "@/components/orders/OrderTrackingForm";

export const metadata: Metadata = {
  title: "অর্ডার ট্র্যাকিং",
  description: "মোবাইল নম্বর ও অর্ডার কোড দিয়ে MM BAZAAR অর্ডারের অবস্থা দেখুন।",
  robots: { index: false, follow: true },
};

export default function TrackOrderPage() {
  return (
    <main className="auth-page">
      <div className="tracking-page-shell">
        <header className="store-header">
          <Link className="store-brand" href="/">
            <span className="store-brand-mark">MM</span>
            <span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span>
          </Link>
          <Link className="legacy-site-link" href="/">হোমপেজ</Link>
        </header>
        <OrderTrackingForm />
      </div>
    </main>
  );
}
