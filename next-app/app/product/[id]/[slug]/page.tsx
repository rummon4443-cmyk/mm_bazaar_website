/* eslint-disable @next/next/no-img-element */

import type { Metadata } from "next";
import Link from "next/link";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { formatBDT } from "@/lib/storefront/format";
import { parseStringArray, parseVariantStock } from "@/lib/storefront/stock";
import {
  categoryHref,
  productHref,
  safeImageUrl,
} from "@/lib/storefront/urls";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string; slug: string }>;
};

async function getProductPageData(id: string) {
  const supabase = createPublicClient();
  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id,title,price,old_price,brand,description,category_id,stock,image_url,image_gallery,sizes,colors,variant_stock,is_flash_sale,avg_rating,review_count,created_at"
    )
    .eq("id", id)
    .or("is_active.eq.true,is_active.is.null")
    .maybeSingle();

  if (error) {
    throw new Error(`Product could not be loaded: ${error.message}`);
  }

  if (!product) return null;

  let category: { id: string; name: string } | null = null;
  if (product.category_id) {
    const { data } = await supabase
      .from("categories")
      .select("id,name")
      .eq("id", product.category_id)
      .or("is_active.eq.true,is_active.is.null")
      .maybeSingle();
    category = data;
  }

  return { product, category };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const data = await getProductPageData(id);

  if (!data) return { title: "পণ্য পাওয়া যায়নি" };

  const image = safeImageUrl(data.product.image_url);
  const canonical = productHref(data.product.id, data.product.title);

  return {
    title: data.product.title,
    description:
      data.product.description?.slice(0, 155) ||
      `${data.product.title} MM BAZAAR-এ দেখুন।`,
    alternates: { canonical },
    openGraph: {
      title: data.product.title,
      description: data.product.description || undefined,
      url: canonical,
      images: image ? [image] : [],
      type: "website",
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { id } = await params;
  const data = await getProductPageData(id);

  if (!data) notFound();

  const { product, category } = data;
  const image = safeImageUrl(product.image_url);
  const gallery = Array.isArray(product.image_gallery)
    ? product.image_gallery.filter(
        (value): value is string => typeof value === "string"
      )
    : [];
  const images = Array.from(
    new Set([image, ...gallery.map((value) => safeImageUrl(value))].filter(Boolean))
  ) as string[];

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
            <Link className="legacy-site-link" href="/">আরও পণ্য দেখুন</Link>
          </nav>
        </header>

        <nav className="store-breadcrumb" aria-label="Breadcrumb">
          <Link href="/">MM BAZAAR</Link>
          {category ? (
            <>
              <span aria-hidden="true">/</span>
              <Link href={categoryHref(category.name)}>{category.name}</Link>
            </>
          ) : null}
          <span aria-hidden="true">/</span>
          <span>{product.title}</span>
        </nav>

        <section className="product-detail">
          <div className="product-detail-gallery">
            {images.length ? (
              images.map((src, index) => (
                <div className="product-detail-image" key={src}>
                  <img src={src} alt={`${product.title} - ${index + 1}`} />
                </div>
              ))
            ) : (
              <div className="product-detail-image product-detail-no-image">
                MM
              </div>
            )}
          </div>

          <div className="product-detail-copy">
            {product.is_flash_sale ? (
              <span className="product-detail-badge">FLASH SALE</span>
            ) : null}
            {category ? (
              <Link
                className="product-detail-category"
                href={categoryHref(category.name)}
              >
                {category.name}
              </Link>
            ) : null}
            <h1>{product.title}</h1>
            {product.brand ? (
              <p className="product-detail-brand">ব্র্যান্ড: {product.brand}</p>
            ) : null}
            <div className="product-detail-price">
              <strong>{formatBDT(product.price)}</strong>
              {product.old_price && product.old_price > product.price ? (
                <del>{formatBDT(product.old_price)}</del>
              ) : null}
            </div>
            <div className="product-detail-meta">
              <span>★ {Number(product.avg_rating || 0).toFixed(1)}</span>
              <span>{Number(product.review_count || 0)} রিভিউ</span>
              <span>
                {Number(product.stock || 0) > 0 ? "স্টকে আছে" : "স্টক শেষ"}
              </span>
            </div>
            {product.description ? (
              <div className="product-detail-description">
                <h2>পণ্যের বিবরণ</h2>
                <p>{product.description}</p>
              </div>
            ) : null}
            <AddToCartButton product={{
              id: product.id,
              title: product.title,
              price: product.price,
              old_price: product.old_price,
              image_url: product.image_url,
              stock: product.stock,
              variant_stock: parseVariantStock(product.variant_stock),
            }} sizes={parseStringArray(product.sizes)} colors={parseStringArray(product.colors)} />
            <p className="product-detail-note">
              অর্ডার ও কেনাকাটার সুবিধা পর্যায়ক্রমে এই নতুন প্ল্যাটফর্মে যুক্ত
              করা হচ্ছে। আপাতত বর্তমান ওয়েবসাইটে কেনাকাটা চালিয়ে যেতে পারবেন।
            </p>
            <a
              className="store-primary-link"
              href="https://mm-bazaar.web.app/"
              target="_blank"
              rel="noreferrer"
            >
              বর্তমান ওয়েবসাইটে অর্ডার করুন <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
