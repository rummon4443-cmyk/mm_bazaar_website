import { createPublicClient } from "@/lib/supabase/public";

export async function getHomeCatalog() {
  const supabase = createPublicClient();

  const [categoriesResult, bannersResult, productsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id,name,icon_url,sort_order,is_active,parent_id")
      .or("is_active.eq.true,is_active.is.null")
      .order("sort_order", { ascending: true }),
    supabase
      .from("banners")
      .select("id,title,image_url,link_url,sort_order,is_active")
      .or("is_active.eq.true,is_active.is.null")
      .order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select(
        "id,title,price,old_price,brand,description,category_id,stock,image_url,is_flash_sale,avg_rating,review_count,created_at,sizes,colors,variant_stock"
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(16),
  ]);

  const firstError =
    categoriesResult.error ?? bannersResult.error ?? productsResult.error;

  if (firstError) {
    throw new Error(`Store catalog could not be loaded: ${firstError.message}`);
  }

  return {
    categories: categoriesResult.data ?? [],
    banners: bannersResult.data ?? [],
    products: productsResult.data ?? [],
  };
}
