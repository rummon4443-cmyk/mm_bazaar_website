import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "./actions";

export const metadata: Metadata = {
  title: "আমার অ্যাকাউন্ট",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    redirect("/login/");
  }

  const userId = data.claims.sub;
  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("name,email,phone,address,loyalty_points")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error(`অ্যাকাউন্টের তথ্য লোড করা যায়নি: ${profileError.message}`);
  }

  const email =
    typeof data.claims.email === "string" ? data.claims.email : profile?.email;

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
          <p>আপনার অ্যাকাউন্টের তথ্য এখানে দেখা যাবে।</p>
        </div>

        <dl className="account-details">
          <div><dt>ইমেইল</dt><dd>{email || "যোগ করা হয়নি"}</dd></div>
          <div><dt>মোবাইল</dt><dd>{profile?.phone || "যোগ করা হয়নি"}</dd></div>
          <div><dt>ঠিকানা</dt><dd>{profile?.address || "যোগ করা হয়নি"}</dd></div>
          <div><dt>লয়্যালটি পয়েন্ট</dt><dd>{profile?.loyalty_points ?? 0}</dd></div>
        </dl>

        <p className="account-migration-note">
          অর্ডার হিস্ট্রি, প্রোফাইল সম্পাদনা, উইশলিস্ট ও সাপোর্ট সুবিধা পরবর্তী
          migration ধাপে যুক্ত হচ্ছে। বর্তমান ওয়েবসাইটে এসব সুবিধা চালু আছে।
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
