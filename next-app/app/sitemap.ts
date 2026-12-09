import type { MetadataRoute } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import { categorySlug, productHref } from "@/lib/storefront/urls";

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
  if (error) {
    throw new Error(`Sitemap data could not be loaded: ${error.message}`);
  }

  const products = productsResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const categoryCounts = new Map<string, number>();

  for (const product of products) {
    if (!product.category_id) continue;
    categoryCounts.set(
      product.category_id,
      (categoryCounts.get(product.category_id) ?? 0) + 1
    );
  }

  const now = new Date();
  const categoryEntries: MetadataRoute.Sitemap = categories
    .filter(
      (category) =>
        categorySlug(category.name) &&
        (categoryCounts.get(category.id) ?? 0) >= 3
    )
    .map((category) => ({
      url: new URL(
        `/category/${categorySlug(category.name)}/`,
        SITE_URL
      ).toString(),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: new URL(productHref(product.id, product.title), SITE_URL).toString(),
    lastModified: product.created_at ? new Date(product.created_at) : now,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    ...categoryEntries,
    ...productEntries,
  ];
}
