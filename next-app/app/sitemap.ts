import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import { categorySlug, productHref } from "@/lib/storefront/urls";
import legacyUrls from "@/lib/storefront/legacy-sitemap-urls.json";

export const dynamic = "force-dynamic";

const SITE_URL = "https://mm-bazaar.web.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicClient();
  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from("products")
      .select("id,title,category_id,created_at")
      .or("is_active.eq.true,is_active.is.null")
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase
      .from("categories")
      .select("id,name")
      .or("is_active.eq.true,is_active.is.null")
      .order("sort_order", { ascending: true }),
  ]);

  const error = productsResult.error ?? categoriesResult.error;
  if (error) throw new Error(`Sitemap data could not be loaded: ${error.message}`);

  const products = productsResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const categoryCounts = new Map<string, number>();
  for (const product of products) {
    if (!product.category_id) continue;
    categoryCounts.set(product.category_id, (categoryCounts.get(product.category_id) ?? 0) + 1);
  }

  const now = new Date();
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  // Preserve every previously indexed URL, even when its current product slug changed.
  for (const url of legacyUrls) {
    try {
      if (new URL(url).origin !== SITE_URL) continue;
      entries.set(url, { url, lastModified: now, changeFrequency: "weekly", priority: url.endsWith("/") ? 0.6 : 0.5 });
    } catch {
      // Ignore malformed legacy entries rather than emit invalid sitemap XML.
    }
  }

  entries.set(`${SITE_URL}/`, { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 });

  for (const category of categories) {
    const slug = categorySlug(category.name);
    if (!slug || (categoryCounts.get(category.id) ?? 0) < 3) continue;
    const url = new URL(`/category/${slug}/`, SITE_URL).toString();
    entries.set(url, { url, lastModified: now, changeFrequency: "weekly", priority: 0.6 });
  }

  for (const product of products) {
    const url = new URL(productHref(product.id, product.title), SITE_URL).toString();
    entries.set(url, {
      url,
      lastModified: product.created_at ? new Date(product.created_at) : now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  return [...entries.values()];
}
