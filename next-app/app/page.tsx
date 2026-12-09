/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { PWAInstallButton } from "@/components/storefront/PWAInstallButton";
import { getHomeCatalog } from "@/lib/storefront/catalog";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { parseStringArray, parseVariantStock } from "@/lib/storefront/stock";
import { formatBDT } from "@/lib/storefront/format";
import {
  categoryHref,
  categorySlug,
  productHref,
  safeImageUrl,
} from "@/lib/storefront/urls";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { categories, banners, products } = await getHomeCatalog();
  const heroBanner = banners[0];
  const heroImage = safeImageUrl(heroBanner?.image_url);
  const visibleCategories = categories.filter((category) =>
    categorySlug(category.name)
  );

  return (
    <main className="storefront">
      <div className="store-shell">
        <header className="store-header">
          <Link className="store-brand" href="/" aria-label="MM BAZAAR home">
            <span className="store-brand-mark">MM</span>
            <span>
              <strong>MM BAZAAR</strong>
              <small>আপনার বিশ্বস্ত অনলাইন শপ</small>
            </span>
          </Link>
          <nav className="store-nav" aria-label="প্রধান নেভিগেশন">
            <a href="#categories">ক্যাটাগরি</a>
            <a href="#products">পণ্যসমূহ</a>
            <Link href="/search/">অনুসন্ধান</Link>
            <Link href="/cart/">কার্ট</Link>\n            <Link href="/wishlist/">পছন্দের তালিকা</Link>
            <Link href="/support/">সাপোর্ট</Link>
            <Link href="/my-orders/">আমার অর্ডার</Link>
            <Link href="/track-order/">অর্ডার ট্র্যাক</Link>
            <Link href="/login/">অ্যাকাউন্ট</Link>
            <a
              className="legacy-site-link"
              href="https://mm-bazaar.web.app/"
              target="_blank"
              rel="noreferrer"
            >
              বর্তমান ওয়েবসাইট
            </a>
          </nav>
        </header>

        <section className="store-hero">
          <div className="store-hero-copy">
            <span className="store-eyebrow">MM BAZAAR · ONLINE SHOPPING</span>
            <h1>{heroBanner?.title || "আপনার পছন্দের পণ্য, এক জায়গায়।"}</h1>
            <p>
              ফ্যাশন, লাইফস্টাইল এবং দৈনন্দিন প্রয়োজনের পণ্য খুঁজুন। পণ্যের
              বিস্তারিত ও বর্তমান দাম দেখে কেনাকাটা করুন।
            </p>
            <a className="store-primary-link" href="#products">
              পণ্য দেখুন <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="store-hero-media">
            {heroImage ? (
              <img src={heroImage} alt={heroBanner?.title || "MM BAZAAR"} />
            ) : (
              <div className="store-hero-placeholder" aria-hidden="true">
                <span>MM</span>
                <strong>BAZAAR</strong>
              </div>
            )}
          </div>
        </section>

        <section className="store-section" id="categories">
          <div className="store-section-heading">
            <div>
              <span className="store-eyebrow">SHOP BY CATEGORY</span>
              <h2>ক্যাটাগরি অনুযায়ী কেনাকাটা</h2>
            </div>
            <span className="store-count">{visibleCategories.length} ক্যাটাগরি</span>
          </div>
          {visibleCategories.length ? (
            <div className="store-category-list">
              {visibleCategories.map((category) => {
                const icon = safeImageUrl(category.icon_url);
                return (
                  <Link
                    className="store-category-chip"
                    href={categoryHref(category.name)}
                    key={category.id}
                  >
                    {icon ? (
                      <img src={icon} alt="" loading="lazy" />
                    ) : (
                      <span className="category-chip-icon" aria-hidden="true">
                        ◈
                      </span>
                    )}
                    <span>{category.name}</span>
                    <span className="category-arrow" aria-hidden="true">↗</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="store-empty">এখনো কোনো সক্রিয় ক্যাটাগরি পাওয়া যায়নি।</p>
          )}
        </section>

        <section className="store-section" id="products">
          <div className="store-section-heading">
            <div>
              <span className="store-eyebrow">LATEST ARRIVALS</span>
              <h2>নতুন পণ্য</h2>
            </div>
            <span className="store-count">{products.length} পণ্য</span>
          </div>
          {products.length ? (
            <div className="store-product-grid">
              {products.map((product) => {
                const image = safeImageUrl(product.image_url);
                return (
                  <article className="store-product-card" key={product.id}>
                    <Link
                      className="store-product-image"
                      href={productHref(product.id, product.title)}
                    >
                      {product.is_flash_sale ? (
                        <span className="flash-label">FLASH SALE</span>
                      ) : null}
                      {image ? (
                        <img
                          src={image}
                          alt={product.title}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span className="product-image-fallback">MM</span>
                      )}
                    </Link>
                    <div className="store-product-info">
                      <Link
                        className="store-product-title"
                        href={productHref(product.id, product.title)}
                      >
                        {product.title}
                      </Link>
                      <div className="store-product-price">
                        <strong>{formatBDT(product.price)}</strong>
                        {product.old_price && product.old_price > product.price ? (
                          <del>{formatBDT(product.old_price)}</del>
                        ) : null}
                      </div>
                      <div className="store-product-meta">
                        <span>★ {Number(product.avg_rating || 0).toFixed(1)}</span>
                        <span>
                          {Number(product.stock || 0) > 0 ? "স্টকে আছে" : "স্টক শেষ"}
                        </span>
                      </div>
                      <AddToCartButton
                        product={{
                          id: product.id,
                          title: product.title,
                          price: product.price,
                          old_price: product.old_price,
                          image_url: product.image_url,
                          stock: product.stock,
                          variant_stock: parseVariantStock(product.variant_stock),
                        }}
                        sizes={parseStringArray(product.sizes)}
                        colors={parseStringArray(product.colors)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="store-empty">এই মুহূর্তে কোনো পণ্য দেখানো যাচ্ছে না।</p>
          )}
        </section>

        <footer className="store-footer">
          <span>© {new Date().getFullYear()} MM BAZAAR</span>
          <span>নিরাপদ ও সহজ অনলাইন কেনাকাটা</span>
          <PWAInstallButton />
        </footer>
      </div>
    </main>
  );
}
