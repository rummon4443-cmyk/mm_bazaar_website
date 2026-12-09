"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";

type AuthMode = "signin" | "signup" | "reset";

const phonePattern = /^01[3-9]\d{8}$/;

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const title =
    mode === "signup"
      ? "নতুন অ্যাকাউন্ট তৈরি করুন"
      : mode === "reset"
        ? "পাসওয়ার্ড রিসেট করুন"
        : "আপনার অ্যাকাউন্টে প্রবেশ করুন";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const supabase = createClient();
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanEmail) throw new Error("আপনার ইমেইল ঠিকানা লিখুন।");

      if (mode === "signup") {
        const cleanPhone = phone.replace(/\D/g, "");
        if (!name.trim()) throw new Error("আপনার নাম লিখুন।");
        if (!phonePattern.test(cleanPhone)) {
          throw new Error("সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর লিখুন।");
        }
        if (password.length < 6) {
          throw new Error("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { name: name.trim(), phone: cleanPhone },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
          },
        });

        if (signUpError) throw signUpError;

        if (data.session) {
          setMessage("অ্যাকাউন্ট তৈরি হয়েছে।");
          router.push("/account/");
          router.refresh();
        } else {
          setMode("signin");
          setPassword("");
          setMessage("ইমেইলে পাঠানো ভেরিফিকেশন লিংকে ক্লিক করে অ্যাকাউন্ট নিশ্চিত করুন।");
        }
        return;
      }

      if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
          }
        );
        if (resetError) throw resetError;
        setMessage("পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।");
        return;
      }

      if (!password) throw new Error("পাসওয়ার্ড লিখুন।");
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInError) throw signInError;

      router.push("/account/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "অনুরোধটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="auth-brand" href="/">
          <span className="store-brand-mark">MM</span>
          <span>
            <strong>MM BAZAAR</strong>
            <small>আপনার বিশ্বস্ত অনলাইন শপ</small>
          </span>
        </Link>

        <div className="auth-heading">
          <span className="store-eyebrow">CUSTOMER ACCOUNT</span>
          <h1 id="auth-title">{title}</h1>
          <p>
            {mode === "signup"
              ? "MM BAZAAR-এ আপনার কেনাকাটার অ্যাকাউন্ট খুলুন।"
              : mode === "reset"
                ? "আপনার অ্যাকাউন্টের ইমেইল দিন।"
                : "আপনার অর্ডার ও অ্যাকাউন্টের তথ্য এক জায়গায় রাখুন।"}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "signup" ? (
            <>
              <label>
                আপনার নাম
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="সম্পূর্ণ নাম"
                  required
                />
              </label>
              <label>
                মোবাইল নম্বর
                <input
                  autoComplete="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="01XXXXXXXXX"
                  maxLength={14}
                  required
                />
              </label>
            </>
          ) : null}

          <label>
            ইমেইল ঠিকানা
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
            />
          </label>

          {mode !== "reset" ? (
            <label>
              পাসওয়ার্ড
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষর"
                minLength={6}
                required
              />
            </label>
          ) : null}

          {error ? <p className="auth-message auth-error" role="alert">{error}</p> : null}
          {message ? <p className="auth-message auth-success" role="status">{message}</p> : null}

          <button className="auth-submit" type="submit" disabled={busy}>
            {busy
              ? "অপেক্ষা করুন..."
              : mode === "signup"
                ? "অ্যাকাউন্ট তৈরি করুন"
                : mode === "reset"
                  ? "রিসেট লিংক পাঠান"
                  : "লগইন করুন"}
          </button>
        </form>

        <div className="auth-links">
          {mode === "signin" ? (
            <>
              <button type="button" onClick={() => { setMode("reset"); setMessage(""); setError(""); }}>
                পাসওয়ার্ড ভুলে গেছেন?
              </button>
              <span>নতুন এখানে? <button type="button" onClick={() => { setMode("signup"); setMessage(""); setError(""); }}>অ্যাকাউন্ট খুলুন</button></span>
            </>
          ) : (
            <button type="button" onClick={() => { setMode("signin"); setMessage(""); setError(""); }}>
              লগইন পেজে ফিরে যান
            </button>
          )}
        </div>

        <Link className="auth-home-link" href="/">← শপিংয়ে ফিরে যান</Link>
      </section>
    </main>
  );
}
