import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/storefront/ProductCard";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 80);
  return {
    title: query ? `“${query}” অনুসন্ধান` : "পণ্য অনুসন্ধান",
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 80);
  let products: Awaited<ReturnType<typeof searchProducts>> = [];

  if (query.length >= 2) {
    products = await searchProducts(query);
  }

  return (
    <main className="storefront">
      <div className="store-shell">
        <header className="store-header">
          <Link className="store-brand" href="/">
            <span className="store-brand-mark">MM</span>
            <span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span>
          </Link>
          <Link className="legacy-site-link" href="/">হোমপেজ</Link>
        </header>

        <section className="store-section search-page-section">
          <span className="store-eyebrow">SEARCH MM BAZAAR</span>
          <h1>পণ্য অনুসন্ধান</h1>
          <form className="store-search-form" action="/search" method="get">
            <input
              type="search"
              name="q"
              defaultValue={query}
              maxLength={80}
              placeholder="পণ্যের নাম বা ব্র্যান্ড লিখুন"
              aria-label="পণ্য অনুসন্ধান"
            />
            <button type="submit">খুঁজুন</button>
          </form>

          {query.length < 2 ? (
            <p className="store-empty">কমপক্ষে ২ অক্ষরের পণ্যের নাম লিখুন।</p>
          ) : products.length ? (
            <>
              <div className="store-section-heading search-results-heading">
                <h2>“{query}” এর ফলাফল</h2>
                <span className="store-count">{products.length}টি পণ্য</span>
              </div>
              <div className="store-product-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          ) : (
            <p className="store-empty">“{query}” নামে কোনো পণ্য পাওয়া যায়নি।</p>
          )}
        </section>
      </div>
    </main>
  );
}

async function searchProducts(query: string) {
  const supabase = createPublicClient();
  const escaped = query.replace(/[%,_()]/g, " ").replace(/\s+/g, " ").trim();
  const pattern = `%${escaped}%`;

  const [titleResult, brandResult] = await Promise.all([
    supabase
      .from("products")
      .select("id,title,price,old_price,image_url,stock,is_flash_sale,avg_rating,sizes,colors,variant_stock")
      .or("is_active.eq.true,is_active.is.null")
      .ilike("title", pattern)
      .order("created_at", { ascending: false })
      .limit(48),
    supabase
      .from("products")
      .select("id,title,price,old_price,image_url,stock,is_flash_sale,avg_rating,sizes,colors,variant_stock")
      .or("is_active.eq.true,is_active.is.null")
      .ilike("brand", pattern)
      .order("created_at", { ascending: false })
      .limit(48),
  ]);

  const error = titleResult.error ?? brandResult.error;
  if (error) {
    throw new Error(`পণ্য অনুসন্ধান করা যায়নি: ${error.message}`);
  }

  const unique = new Map<string, NonNullable<typeof titleResult.data>[number]>();
  for (const product of [...(titleResult.data ?? []), ...(brandResult.data ?? [])]) {
    unique.set(product.id, product);
  }

  return Array.from(unique.values()).slice(0, 48);
}
