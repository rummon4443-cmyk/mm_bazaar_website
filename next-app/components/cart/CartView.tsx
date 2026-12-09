"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCart } from "./CartProvider";
import { formatBDT } from "@/lib/storefront/format";
import { productHref, safeImageUrl } from "@/lib/storefront/urls";

export function CartView() {
  const { lines, totalQty, subtotal, updateQty, removeLine, clearCart } = useCart();

  return (
    <main className="storefront">
      <div className="store-shell">
        <header className="store-header">
          <Link className="store-brand" href="/">
            <span className="store-brand-mark">MM</span>
            <span><strong>MM BAZAAR</strong><small>আপনার বিশ্বস্ত অনলাইন শপ</small></span>
          </Link>
          <nav className="store-nav"><Link href="/login/">অ্যাকাউন্ট</Link><Link className="legacy-site-link" href="/">শপিং চালিয়ে যান</Link></nav>
        </header>

        <section className="store-section cart-page-section">
          <div className="store-section-heading">
            <div>
              <span className="store-eyebrow">YOUR SHOPPING BAG</span>
              <h1>আপনার শপিং কার্ট</h1>
            </div>
            <span className="store-count">{totalQty}টি পণ্য</span>
          </div>

          {lines.length ? (
            <div className="cart-layout">
              <div className="cart-lines">
                {lines.map((line) => {
                  const image = safeImageUrl(line.product.image_url);
                  return (
                    <article className="cart-line" key={line.key}>
                      <Link className="cart-line-image" href={productHref(line.product.id, line.product.title)}>
                        {image ? <img src={image} alt={line.product.title} /> : <span>MM</span>}
                      </Link>
                      <div className="cart-line-info">
                        <Link className="cart-line-title" href={productHref(line.product.id, line.product.title)}>
                          {line.product.title}
                        </Link>
                        {line.size || line.color ? (
                          <p className="cart-line-variant">
                            {[line.size && `সাইজ: ${line.size}`, line.color && `রং: ${line.color}`].filter(Boolean).join(" · ")}
                          </p>
                        ) : null}
                        <strong className="cart-line-price">{formatBDT(line.product.price)}</strong>
                        <div className="cart-line-controls">
                          <div className="cart-quantity">
                            <button type="button" onClick={() => updateQty(line.key, -1)} aria-label="পরিমাণ কমান">−</button>
                            <span>{line.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateQty(line.key, 1)}
                              aria-label="পরিমাণ বাড়ান"
                              disabled={line.product.stock != null && line.qty >= line.product.stock}
                            >＋</button>
                          </div>
                          <button className="cart-remove" type="button" onClick={() => removeLine(line.key)}>সরিয়ে ফেলুন</button>
                        </div>
                      </div>
                      <strong className="cart-line-total">{formatBDT(line.product.price * line.qty)}</strong>
                    </article>
                  );
                })}
                <button className="cart-clear" type="button" onClick={clearCart}>কার্ট খালি করুন</button>
              </div>

              <aside className="cart-summary">
                <span className="store-eyebrow">ORDER SUMMARY</span>
                <h2>অর্ডারের সারাংশ</h2>
                <div><span>মোট পণ্য</span><strong>{totalQty}টি</strong></div>
                <div><span>সাবটোটাল</span><strong>{formatBDT(subtotal)}</strong></div>
                <p>ডেলিভারি চার্জ, কুপন ও চূড়ান্ত মূল্য Checkout পর্যায়ে যাচাই করা হবে।</p>
                <div className="cart-checkout-notice">
                  নিরাপদ Checkout migration এখনো সম্পন্ন হয়নি। ভুল অর্ডার বা ভুল দাম দেখানোর চেয়ে এই ধাপটি যাচাই করে চালু করাই ভালো।
                </div>
                <Link className="cart-continue-link" href="/">আরও পণ্য দেখুন</Link>
              </aside>
            </div>
          ) : (
            <div className="cart-empty">
              <span aria-hidden="true">🛍️</span>
              <h2>আপনার কার্ট এখনো খালি</h2>
              <p>পছন্দের পণ্য কার্টে যোগ করলে এখানে দেখা যাবে।</p>
              <Link className="store-primary-link" href="/">পণ্য দেখতে যান ↗</Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
