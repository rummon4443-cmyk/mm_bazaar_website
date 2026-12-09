/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useWishlist } from "@/components/wishlist/WishlistProvider";
import { formatBDT } from "@/lib/storefront/format";
import { productHref, safeImageUrl } from "@/lib/storefront/urls";
import { createPublicClient } from "@/lib/supabase/public";
type WishlistProduct = { id: string; title: string; price: number; old_price: number | null; image_url: string | null; stock: number | null };
export default function WishlistPage() {
  const { ids, hydrated, remove, clear } = useWishlist();
  const [products, setProducts] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const visibleProducts = ids.length ? products.filter((product) => ids.includes(product.id)) : [];
  useEffect(() => {
    let active = true;
    if (!hydrated) return;
    if (!ids.length) return;
    // Start the asynchronous product lookup for the current saved IDs.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    createPublicClient().from("products").select("id,title,price,old_price,image_url,stock").in("id", ids).or("is_active.eq.true,is_active.is.null")
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError("পছন্দের পণ্য লোড করা যায়নি। পরে আবার চেষ্টা করুন।");
        else { setError(""); const byId = new Map((data ?? []).map((product) => [product.id, product])); setProducts(ids.map((id) => byId.get(id)).filter((product): product is WishlistProduct => Boolean(product))); }
        setLoading(false);
      });
    return () => { active = false; };
  }, [ids, hydrated]);
  return <main className="storefront"><div className="store-shell">
    <header className="store-header"><Link className="store-brand" href="/"><span className="store-brand-mark">MM</span><span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span></Link><nav className="store-nav"><Link href="/cart/">কার্ট</Link><Link href="/account/">অ্যাকাউন্ট</Link></nav></header>
    <section className="store-section"><div className="store-section-heading"><div><span className="store-eyebrow">YOUR COLLECTION</span><h1>পছন্দের তালিকা</h1></div><span className="store-count">{ids.length}টি পণ্য</span></div>
      {!hydrated || loading ? <p className="store-empty">পছন্দের পণ্য লোড হচ্ছে...</p> : null}
      {error ? <p className="store-empty" role="alert">{error}</p> : null}
      {hydrated && !loading && !error && visibleProducts.length === 0 ? <div className="store-empty"><p>আপনার পছন্দের তালিকা এখনো খালি।</p><Link className="store-primary-link" href="/">পণ্য দেখুন ↗</Link></div> : null}
      {visibleProducts.length > 0 ? <><div className="store-product-grid">{visibleProducts.map((product) => { const image = safeImageUrl(product.image_url); return <article className="store-product-card" key={product.id}><Link className="store-product-image" href={productHref(product.id, product.title)}>{image ? <img src={image} alt={product.title} loading="lazy" /> : <span className="product-image-fallback">MM</span>}</Link><div className="store-product-info"><Link className="store-product-title" href={productHref(product.id, product.title)}>{product.title}</Link><div className="store-product-price"><strong>{formatBDT(product.price)}</strong>{product.old_price && product.old_price > product.price ? <del>{formatBDT(product.old_price)}</del> : null}</div><div className="wishlist-card-actions"><Link href={productHref(product.id, product.title)}>বিস্তারিত</Link><button type="button" onClick={() => remove(product.id)}>সরান</button></div></div></article>; })}</div><button className="wishlist-clear" type="button" onClick={clear}>সব পণ্য সরান</button></> : null}
    </section>
  </div></main>;
}
