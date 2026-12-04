import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return btoa(binary);
}
function parseModelJson(raw: string): Record<string, unknown> {
  const cleaned = raw.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\`\`\`$/, "");
  return JSON.parse(cleaned);
}
async function readProductImage(imageUrl: string): Promise<{ mimeType: string; data: string }> {
  const url = new URL(imageUrl);
  const allowed = url.protocol === "https:" &&
    (url.hostname === "resellhat.com" || url.hostname.endsWith(".resellhat.com") || url.hostname === "i.ibb.co");
  if (!allowed) throw new Error("Image host is not in the approved supplier image allowlist");
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Image fetch failed: HTTP ${response.status}`);
  const mimeType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mimeType)) {
    throw new Error("Image URL did not return a supported image");
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.length < 1000 || buffer.length > 5 * 1024 * 1024) throw new Error("Image size is invalid or exceeds 5 MB");
  return { mimeType, data: bytesToBase64(buffer) };
}
async function classifyWithGemini(
  apiKey: string,
  product: Record<string, unknown>,
  image: { mimeType: string; data: string },
  categories: Array<{ id: string; name: string }>,
) {
  const prompt = `You are a strict ecommerce product taxonomy auditor. Do not trust the supplier category or the current database category. Analyze the image and text independently, then compare them.
Allowed categories (choose IDs only from this list): ${JSON.stringify(categories)}
Product title: ${String(product.title || "")}
Brand: ${String(product.brand || "")}
Description: ${String(product.description || "").slice(0, 3000)}
Supplier category label (untrusted): ${String(product.supplier_category_raw || "")}
Return ONLY JSON with this exact schema:
{"is_product_image":true,"visual_category_id":"<allowed id or empty>","visual_category_confidence":0.0,"text_category_id":"<allowed id or empty>","text_category_confidence":0.0,"final_category_id":"<allowed id or empty>","same_product_type":true,"notes":"short reason","visual_description":"short description"}
Rules: classify the actual item shown, not background, model, packaging text, or promotional graphics. For clothing distinguish men's, women's, and baby/kids only when evidence is clear. For accessories distinguish footwear, bags, watches, jewelry, electronics, beauty, home, kitchen, and other types accurately. If the image is unclear, collage/mixed products, not a product photo, or evidence conflicts, use empty final_category_id. Never guess. Confidence must be 0..1. Set final_category_id only when visual and text category IDs match and both confidences are at least 0.90.`;
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: prompt },
          { inline_data: { mime_type: image.mimeType, data: image.data } },
        ] }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
    },
  );
  const raw = await response.text();
  if (!response.ok) throw new Error(`Gemini API error ${response.status}: ${raw.slice(0, 500)}`);
  const envelope = JSON.parse(raw);
  const text = envelope?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
  if (!text) throw new Error("Vision model returned an empty response");
  return parseModelJson(text);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const geminiKey = Deno.env.get("GEMINI_API_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Supabase function secrets are missing" }, 500);
  if (!geminiKey) return json({ error: "GEMINI_API_KEY secret is not configured. Add it in Supabase Edge Function secrets before starting the visual audit." }, 503);

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: allowed, error: authError } = await userClient.rpc("admin_can_manage_products");
  if (authError || allowed !== true) return json({ error: "You are not allowed to run product category audits" }, 403);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const action = String(body.action || "batch");

  if (action === "retry_failed") {
    const { data, error } = await admin.from("products")
      .update({ category_ai_status: "not_checked", category_ai_notes: null })
      .eq("category_ai_status", "failed")
      .eq("category_locked", false)
      .select("id");
    if (error) return json({ error: error.message }, 500);
    return json({ retried: data?.length || 0 });
  }

  const limit = Math.max(1, Math.min(10, Number(body.limit) || 5));
  const { data: categories, error: categoryError } = await admin.from("categories")
    .select("id,name,parent_id").eq("is_active", true).order("sort_order", { ascending: true });
  if (categoryError || !categories?.length) return json({ error: categoryError?.message || "No active categories found" }, 500);

  const { data: products, error: productError } = await admin.from("products")
    .select("id,title,brand,description,image_url,supplier_category_raw,category_id,category_previous_id,category_locked,sizes,colors")
    .eq("category_ai_status", "not_checked")
    .eq("category_locked", false)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (productError) return json({ error: productError.message }, 500);

  const results: Array<Record<string, unknown>> = [];
  for (const product of products || []) {
    try {
      const imageUrl = String(product.image_url || "");
      if (!imageUrl || imageUrl.includes("via.placeholder.com")) throw new Error("Product has no usable image; manual review required");
      const image = await readProductImage(imageUrl);
      const verdict = await classifyWithGemini(geminiKey, product, image, categories);
      const allowedIds = new Set(categories.map((c: { id: string }) => c.id));
      const visualId = String(verdict.visual_category_id || "");
      const textId = String(verdict.text_category_id || "");
      const finalId = String(verdict.final_category_id || "");
      const visualConfidence = Math.max(0, Math.min(1, Number(verdict.visual_category_confidence) || 0));
      const textConfidence = Math.max(0, Math.min(1, Number(verdict.text_category_confidence) || 0));
      const consensus = verdict.is_product_image === true &&
        verdict.same_product_type === true &&
        !!finalId && visualId === textId && finalId === visualId &&
        allowedIds.has(finalId) && visualConfidence >= 0.90 && textConfidence >= 0.90;

      const visualName = categories.find((c: { id: string; name: string }) => c.id === visualId)?.name || null;
      const textName = categories.find((c: { id: string; name: string }) => c.id === textId)?.name || null;
      const update = consensus
        ? {
            category_id: finalId,
            category_confidence: Math.min(visualConfidence, textConfidence),
            category_match_type: "image_text_ai_consensus",
            category_review_status: "auto",
            category_image_label: visualName,
            category_image_confidence: visualConfidence,
            category_text_label: textName,
            category_ai_model: "gemini-2.5-flash",
            category_ai_notes: String(verdict.notes || "").slice(0, 1000),
            category_ai_checked_at: new Date().toISOString(),
            category_ai_status: "verified",
          }
        : {
            category_id: null,
            category_confidence: Math.min(visualConfidence, textConfidence),
            category_match_type: "image_text_conflict",
            category_review_status: "pending",
            category_image_label: visualName,
            category_image_confidence: visualConfidence,
            category_text_label: textName,
            category_ai_model: "gemini-2.5-flash",
            category_ai_notes: String(verdict.notes || "Image and text did not reach a safe consensus").slice(0, 1000),
            category_ai_checked_at: new Date().toISOString(),
            category_ai_status: "needs_review",
          };
      const { error: updateError } = await admin.from("products").update(update).eq("id", product.id).eq("category_locked", false);
      if (updateError) throw updateError;
      if (!consensus) {
        const candidateId = visualId && visualId === textId && allowedIds.has(visualId) ? visualId : null;
        const candidates = [
          ...(visualId && allowedIds.has(visualId) ? [{ category_id: visualId, source: "image", confidence: visualConfidence }] : []),
          ...(textId && allowedIds.has(textId) ? [{ category_id: textId, source: "text", confidence: textConfidence }] : []),
        ];
        const { error: reviewError } = await admin.from("product_category_reviews").upsert({
          product_id: product.id,
          raw_category: String(product.supplier_category_raw || ""),
          suggested_category_id: candidateId,
          confidence: Math.min(visualConfidence, textConfidence),
          match_type: "image_text_conflict",
          candidates,
          status: "pending",
          updated_at: new Date().toISOString(),
        }, { onConflict: "product_id" });
        if (reviewError) throw reviewError;
      }
      results.push({ id: product.id, status: consensus ? "verified" : "needs_review", category: consensus ? visualName : null });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown classification error";
      await admin.from("products").update({
        category_id: null,
        category_review_status: "pending",
        category_match_type: "image_audit_failed",
        category_ai_notes: message.slice(0, 1000),
        category_ai_checked_at: new Date().toISOString(),
        category_ai_status: "failed",
      }).eq("id", product.id).eq("category_locked", false);
      results.push({ id: product.id, status: "failed", error: message });
    }
  }

  const { count: remaining } = await admin.from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_ai_status", "not_checked")
    .eq("category_locked", false)
    .eq("is_active", true);

  return json({
    requested: limit,
    processed: results.length,
    verified: results.filter((r) => r.status === "verified").length,
    needs_review: results.filter((r) => r.status === "needs_review").length,
    failed: results.filter((r) => r.status === "failed").length,
    remaining: remaining || 0,
    results,
  });
});
