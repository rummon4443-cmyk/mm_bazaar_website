import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  ImageMagick,
  initializeImageMagick,
  MagickFormat,
} from "npm:@imagemagick/magick-wasm@0.0.47";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

// Initialize the WASM encoder once per warm Edge Function instance.
const wasmBytes = await Deno.readFile(
  new URL("magick.wasm", import.meta.resolve("npm:@imagemagick/magick-wasm@0.0.47")),
);
await initializeImageMagick(wasmBytes);

async function encodeWebp(input: Uint8Array): Promise<Uint8Array> {
  const encoded = await ImageMagick.read(input, (image) => {
    image.quality = 82;
    return image.write(MagickFormat.WebP, (data) => new Uint8Array(data));
  });
  if (!(encoded instanceof Uint8Array) || encoded.length < 16) {
    throw new Error("WebP conversion returned an invalid image");
  }
  // Verify the output container signature before it reaches public storage.
  if (
    String.fromCharCode(...encoded.slice(0, 4)) !== "RIFF" ||
    String.fromCharCode(...encoded.slice(8, 12)) !== "WEBP"
  ) {
    throw new Error("Converted image is not a valid WebP file");
  }
  return encoded;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return reply({ error: "Authentication required" }, 401);
  }

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !anon || !service) {
    return reply({ error: "Supabase function secrets are missing" }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply({ error: "Invalid JSON body" }, 400);
  }

  const encoded = typeof body.image_base64 === "string" ? body.image_base64 : "";
  if (!encoded || encoded.length > 7 * 1024 * 1024) {
    return reply({ error: "Image payload is missing or too large" }, 413);
  }
  if (body.content_type !== "image/jpeg") {
    return reply({ error: "Only JPEG images are accepted" }, 415);
  }

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: allowed, error: authError } = await userClient.rpc("admin_can_manage_products");
  if (authError || allowed !== true) {
    return reply({ error: "আপনার ছবি আপলোড করার অনুমতি নেই" }, 403);
  }

  let bytes: Uint8Array;
  try {
    const binary = atob(encoded);
    if (binary.length === 0 || binary.length > 5 * 1024 * 1024) {
      return reply({ error: "Image must be between 1 byte and 5 MB" }, 413);
    }
    bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return reply({ error: "Invalid Base64 image data" }, 400);
  }

  // The existing Android uploader sends JPEG. Validate bytes, not just MIME metadata.
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return reply({ error: "Uploaded content is not a valid JPEG" }, 415);
  }

  let webpBytes: Uint8Array;
  try {
    webpBytes = await encodeWebp(bytes);
  } catch (error) {
    console.error("Server-side WebP conversion failed", error);
    return reply({ error: "ছবিটি WebP-তে রূপান্তর করা যায়নি। মূল ছবি সংরক্ষিত হয়নি।" }, 422);
  }

  const admin = createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return reply({ error: "Invalid user session" }, 401);

  const basePath = `admin/${userData.user.id}/${crypto.randomUUID()}`;
  const originalPath = `${basePath}-original.jpg`;
  const webpPath = `${basePath}.webp`;
  const bucket = admin.storage.from("product-images");

  // Keep the uploaded original intact; serve the converted WebP to customers.
  const { error: originalError } = await bucket.upload(originalPath, bytes, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (originalError) {
    return reply({ error: `Original image storage failed: ${originalError.message}` }, 500);
  }

  const { error: webpError } = await bucket.upload(webpPath, webpBytes, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (webpError) {
    await bucket.remove([originalPath]);
    return reply({ error: `WebP image storage failed: ${webpError.message}` }, 500);
  }

  const publicUrl = bucket.getPublicUrl(webpPath).data.publicUrl;
  const originalUrl = bucket.getPublicUrl(originalPath).data.publicUrl;
  return reply({
    public_url: publicUrl,
    original_url: originalUrl,
    path: webpPath,
    original_path: originalPath,
    format: "webp",
    original_bytes: bytes.length,
    optimized_bytes: webpBytes.length,
  });
});
