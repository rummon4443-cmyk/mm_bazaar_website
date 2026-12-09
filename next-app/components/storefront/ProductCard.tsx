/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { WishlistButton } from "@/components/wishlist/WishlistButton";
import type { Tables } from "@/lib/supabase/database.types";
import { formatBDT } from "@/lib/storefront/format";
import { parseStringArray, parseVariantStock } from "@/lib/storefront/stock";
import { productHref, safeImageUrl } from "@/lib/storefront/urls";

type Product = Pick<
  Tables<"products">,
  | "id"
  | "title"
  | "price"
  | "old_price"
  | "image_url"
  | "stock"
  | "is_flash_sale"
  | "avg_rating"
  | "sizes"
  | "colors"
  | "variant_stock"
>;

export function ProductCard({ product }: { product: Product }) {
  const image = safeImageUrl(product.image_url);

  return (
    <article className="store-product-card">
      <WishlistButton productId={product.id} />
      <Link className="store-product-image" href={productHref(product.id, product.title)}>
        {product.is_flash_sale ? <span className="flash-label">FLASH SALE</span> : null}
        {image ? <img src={image} alt={product.title} loading="lazy" decoding="async" /> : <span className="product-image-fallback">MM</span>}
      </Link>
      <div className="store-product-info">
        <Link className="store-product-title" href={productHref(product.id, product.title)}>{product.title}</Link>
        <div className="store-product-price">
          <strong>{formatBDT(product.price)}</strong>
          {product.old_price && product.old_price > product.price ? <del>{formatBDT(product.old_price)}</del> : null}
        </div>
        <div className="store-product-meta">
          <span>★ {Number(product.avg_rating || 0).toFixed(1)}</span>
          <span>{Number(product.stock || 0) > 0 ? "স্টকে আছে" : "স্টক শেষ"}</span>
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
}
