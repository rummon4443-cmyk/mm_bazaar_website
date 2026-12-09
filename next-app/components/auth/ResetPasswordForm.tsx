"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }
    if (password !== confirmPassword) {
      setError("দুটি পাসওয়ার্ড মিলছে না।");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      setSuccess("পাসওয়ার্ড পরিবর্তন হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।");
      setPassword("");
      setConfirmPassword("");
      window.setTimeout(() => router.replace("/account/"), 1200);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "পাসওয়ার্ড পরিবর্তন করা যায়নি।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" href="/">
          <span className="store-brand-mark">MM</span>
          <span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span>
        </Link>
        <div className="auth-heading">
          <span className="store-eyebrow">ACCOUNT SECURITY</span>
          <h1>নতুন পাসওয়ার্ড দিন</h1>
          <p>আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড নির্ধারণ করুন।</p>
        </div>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            নতুন পাসওয়ার্ড
            <input type="password" autoComplete="new-password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          <label>
            পাসওয়ার্ড নিশ্চিত করুন
            <input type="password" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          </label>
          {error ? <p className="auth-message auth-error" role="alert">{error}</p> : null}
          {success ? <p className="auth-message auth-success" role="status">{success}</p> : null}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "সংরক্ষণ হচ্ছে..." : "নতুন পাসওয়ার্ড সংরক্ষণ করুন"}</button>
        </form>
      </section>
    </main>
  );
}
