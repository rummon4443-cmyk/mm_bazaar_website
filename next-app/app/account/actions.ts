"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login/");
}

export async function updateProfileAction(formData: FormData) {
  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || !data?.claims?.sub) {
    redirect("/login/");
  }

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
  const address = String(formData.get("address") ?? "").trim();

  if (name.length < 2 || name.length > 100) {
    redirect("/account/?profile_error=name");
  }
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    redirect("/account/?profile_error=phone");
  }
  if (address.length > 500) {
    redirect("/account/?profile_error=address");
  }

  const { error } = await supabase
    .from("users")
    .update({ name, phone, address })
    .eq("id", data.claims.sub);

  if (error) {
    redirect("/account/?profile_error=save");
  }

  redirect("/account/?profile_saved=1");
}
