import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sendSupportMessage, markSupportRead } from "./actions";

type PageProps = { searchParams: Promise<{ sent?: string; error?: string }> };

export default async function SupportPage({ searchParams }: PageProps) {
  const supabase = await createClient();
  const [{ data: claimsData, error: claimsError }, query] = await Promise.all([
    supabase.auth.getClaims(),
    searchParams,
  ]);
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") redirect("/login/?next=%2Fsupport%2F");

  const [{ data: messages, error }, { data: profile }] = await Promise.all([
    supabase.from("chat_messages").select("id,sender_id,text,timestamp").eq("chat_id", userId).order("timestamp", { ascending: true }).limit(100),
    supabase.from("users").select("name").eq("id", userId).maybeSingle(),
  ]);
  if (error) throw new Error("সাপোর্ট মেসেজ লোড করা যায়নি।");
  await markSupportRead();

  return (
    <main className="storefront"><div className="store-shell">
      <header className="store-header"><Link className="store-brand" href="/"><span className="store-brand-mark">MM</span><span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span></Link><nav className="store-nav"><Link href="/account/">অ্যাকাউন্ট</Link><Link href="/cart/">কার্ট</Link></nav></header>
      <section className="support-page">
        <div className="store-section-heading"><div><span className="store-eyebrow">CUSTOMER CARE</span><h1>কাস্টমার সাপোর্ট</h1><p>হ্যালো {profile?.name || "গ্রাহক"}, আপনার প্রশ্ন বা সমস্যাটি লিখুন।</p></div></div>
        {query.sent ? <p className="support-notice" role="status">আপনার মেসেজ পাঠানো হয়েছে।</p> : null}
        {query.error ? <p className="support-notice is-error" role="alert">মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।</p> : null}
        <div className="support-message-list" aria-live="polite">
          {messages?.length ? messages.map((message) => <article className={message.sender_id === userId ? "support-message is-mine" : "support-message"} key={message.id}><p>{message.text}</p><time>{message.timestamp ? new Date(message.timestamp).toLocaleString("bn-BD") : ""}</time></article>) : <p className="store-empty">এখনো কোনো মেসেজ নেই। নিচে লিখে আমাদের সাথে যোগাযোগ শুরু করুন।</p>}
        </div>
        <form action={sendSupportMessage} className="support-compose">
          <label htmlFor="support-message">আপনার মেসেজ</label>
          <textarea id="support-message" name="message" required maxLength={2000} rows={4} placeholder="আপনার প্রশ্ন বা সমস্যাটি লিখুন..." />
          <button className="store-primary-link" type="submit">মেসেজ পাঠান ↗</button>
        </form>
        <p className="support-footnote">প্রতিটি মেসেজ আপনার অ্যাকাউন্টের সাথে সংরক্ষিত হয়।</p>
      </section>
    </div></main>
  );
}
