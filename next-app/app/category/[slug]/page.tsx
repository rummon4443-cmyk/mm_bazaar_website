import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/storefront/ProductCard";
import { createPublicClient } from "@/lib/supabase/public";
import { categoryHref, categorySlug } from "@/lib/storefront/urls";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

async function getCategoryPageData(slug: string) {
  const supabase = createPublicClient();
  const { data: categories, error: categoryError } = await supabase
    .from("categories")
    .select("id,name,icon_url,sort_order,is_active,parent_id")
    .or("is_active.eq.true,is_active.is.null")
    .order("sort_order", { ascending: true });

  if (categoryError) {
    throw new Error(`Categories could not be loaded: ${categoryError.message}`);
  }

  const category = (categories ?? []).find(
    (item) => categorySlug(item.name) === slug
  );

  if (!category) return null;

  const { data: products, error: productsError } = await supabase
    .from("products")
    .select(
      "id,title,price,old_price,image_url,stock,is_flash_sale,avg_rating,category_id,created_at,sizes,colors,variant_stock"
    )
    .or("is_active.eq.true,is_active.is.null")
    .eq("category_id", category.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (productsError) {
    throw new Error(`Category products could not be loaded: ${productsError.message}`);
  }

  return { category, products: products ?? [] };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryPageData(slug);

  if (!data) return { title: "ক্যাটাগরি পাওয়া যায়নি" };

  return {
    title: `${data.category.name} পণ্য`,
    description: `${data.category.name} ক্যাটাগরির পণ্য MM BAZAAR-এ দেখুন।`,
    alternates: { canonical: categoryHref(data.category.name) },
    robots: { index: data.products.length >= 3, follow: true },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const data = await getCategoryPageData(slug);

  if (!data) notFound();

  return (
    <main className="storefront">
      <div className="store-shell">
        <header className="store-header">
          <Link className="store-brand" href="/">
            <span className="store-brand-mark">MM</span>
            <span>
              <strong>MM BAZAAR</strong>
              <small>আপনার বিশ্বস্ত অনলাইন শপ</small>
            </span>
          </Link>
          <nav className="store-nav">
            <Link href="/cart/">কার্ট</Link>
            <Link href="/login/">অ্যাকাউন্ট</Link>
            <Link className="legacy-site-link" href="/">হোমপেজ</Link>
          </nav>
        </header>

        <nav className="store-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">MM BAZAAR</Link>
          <span aria-hidden="true">/</span>
          <span>{data.category.name}</span>
        </nav>

        <section className="store-section category-page-section">
          <div className="store-section-heading">
            <div>
              <span className="store-eyebrow">SHOP CATEGORY</span>
              <h1>{data.category.name}</h1>
            </div>
            <span className="store-count">{data.products.length} পণ্য</span>
          </div>

          {data.products.length ? (
            <div className="store-product-grid">
              {data.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <p className="store-empty">এই ক্যাটাগরিতে এখনো কোনো পণ্য নেই।</p>
          )}
        </section>
      </div>
    </main>
  );
}
