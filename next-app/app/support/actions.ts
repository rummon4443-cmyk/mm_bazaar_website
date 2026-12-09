"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function sendSupportMessage(formData: FormData) {
  const text = String(formData.get("message") ?? "").trim();
  if (!text || text.length > 2000) redirect("/support/?error=invalid");
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") redirect("/login/?next=%2Fsupport%2F");

  const { data: profile } = await supabase.from("users").select("name,phone,email").eq("id", userId).maybeSingle();
  const now = new Date().toISOString();
  const { error: chatError } = await supabase.from("chats").upsert({
    id: userId,
    user_id: userId,
    user_name: profile?.name || "গ্রাহক",
    phone: profile?.phone || "",
    email: profile?.email || claimsData.claims.email || "",
    last_message: text,
    unread_for_admin: true,
    unread_for_user: false,
    updated_at: now,
  }, { onConflict: "id" });
  if (chatError) redirect("/support/?error=send");

  const { error: messageError } = await supabase.from("chat_messages").insert({
    chat_id: userId,
    sender_id: userId,
    text,
    timestamp: now,
  });
  if (messageError) redirect("/support/?error=send");
  revalidatePath("/support/");
  redirect("/support/?sent=1");
}

export async function markSupportRead() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") return;
  await supabase.from("chats").update({ unread_for_user: false }).eq("id", userId);
  revalidatePath("/support/");
}
