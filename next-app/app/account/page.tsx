import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatBDT } from "@/lib/storefront/format";
import { signOutAction, updateProfileAction } from "./actions";

export const metadata: Metadata = {
  title: "আমার অ্যাকাউন্ট",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type AccountPageProps = {
  searchParams: Promise<{
    profile_saved?: string;
    profile_error?: string;
  }>;
};

const profileErrors: Record<string, string> = {
  name: "নাম ২ থেকে ১০০ অক্ষরের মধ্যে লিখুন।",
  phone: "সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর লিখুন।",
  address: "ঠিকানা সর্বোচ্চ ৫০০ অক্ষরের মধ্যে লিখুন।",
  save: "প্রোফাইল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।",
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    redirect("/login/");
  }

  const userId = data.claims.sub;
  const [{ data: profile, error: profileError }, { data: orders, error: ordersError }] =
    await Promise.all([
      supabase
        .from("users")
        .select("name,email,phone,address,loyalty_points")
        .eq("id", userId)
        .maybeSingle(),
      supabase.rpc("get_my_orders_safe"),
    ]);

  if (profileError) {
    throw new Error(`অ্যাকাউন্টের তথ্য লোড করা যায়নি: ${profileError.message}`);
  }
  if (ordersError) {
    throw new Error(`অর্ডার হিস্ট্রি লোড করা যায়নি: ${ordersError.message}`);
  }

  const email =
    typeof data.claims.email === "string" ? data.claims.email : profile?.email;
  const customerOrders = (orders ?? []).slice(0, 10);

  return (
    <main className="auth-page">
      <section className="account-card">
        <header className="account-card-header">
          <Link className="auth-brand" href="/">
            <span className="store-brand-mark">MM</span>
            <span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span>
          </Link>
          <span className="account-status">লগইন করা আছে</span>
        </header>

        <div className="account-welcome">
          <span className="store-eyebrow">MY ACCOUNT</span>
          <h1>স্বাগতম, {profile?.name?.trim() || "গ্রাহক"}!</h1>
          <p>আপনার প্রোফাইল ও সাম্প্রতিক অর্ডার এখানে দেখতে পারবেন।</p>
        </div>

        {params.profile_saved === "1" ? (
          <p className="auth-message auth-success" role="status">প্রোফাইল সফলভাবে আপডেট হয়েছে।</p>
        ) : null}
        {params.profile_error && profileErrors[params.profile_error] ? (
          <p className="auth-message auth-error" role="alert">{profileErrors[params.profile_error]}</p>
        ) : null}

        <form className="account-profile-form" action={updateProfileAction}>
          <h2>প্রোফাইল তথ্য</h2>
          <label>
            নাম
            <input name="name" defaultValue={profile?.name ?? ""} minLength={2} maxLength={100} required />
          </label>
          <label>
            ইমেইল
            <input value={email ?? ""} readOnly aria-readonly="true" />
          </label>
          <label>
            মোবাইল নম্বর
            <input name="phone" defaultValue={profile?.phone ?? ""} inputMode="tel" autoComplete="tel" maxLength={14} required />
          </label>
          <label>
            ঠিকানা
            <textarea name="address" defaultValue={profile?.address ?? ""} rows={3} maxLength={500} />
          </label>
          <button className="auth-submit" type="submit">প্রোফাইল সংরক্ষণ করুন</button>
        </form>

        <div className="account-loyalty">
          <span>লয়্যালটি পয়েন্ট</span>
          <strong>{profile?.loyalty_points ?? 0}</strong>
        </div>

        <section className="account-orders">
          <div className="account-orders-heading">
            <h2>সাম্প্রতিক অর্ডার</h2>
            <span>{orders?.length ?? 0}টি অর্ডার</span>
          </div>
          {customerOrders.length ? (
            <div className="account-order-list">
              {customerOrders.map((order) => (
                <article className="account-order-item" key={order.id}>
                  <div>
                    <strong>অর্ডার #{order.id.slice(0, 8)}</strong>
                    <small>{order.created_at ? new Date(order.created_at).toLocaleDateString("bn-BD") : "তারিখ নেই"}</small>
                  </div>
                  <div className="account-order-meta">
                    <strong>{formatBDT(order.total_amount)}</strong>
                    <span>{order.status}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="store-empty">এখনো কোনো অর্ডার পাওয়া যায়নি।</p>
          )}
        </section>

        <p className="account-migration-note">
          অর্ডার বাতিল, অতিথি অর্ডার ট্র্যাকিং, উইশলিস্ট, রিভিউ ও সাপোর্ট সুবিধা
          নিরাপত্তা যাচাইয়ের পর পরবর্তী ধাপে যুক্ত হবে।
        </p>

        <div className="account-actions">
          <a className="store-primary-link" href="https://mm-bazaar.web.app/">বর্তমান ওয়েবসাইটে যান ↗</a>
          <form action={signOutAction}>
            <button className="auth-secondary" type="submit">লগআউট</button>
          </form>
        </div>
        <Link className="auth-home-link" href="/">← হোমপেজে ফিরে যান</Link>
      </section>
    </main>
  );
}
