"use client";
import { useWishlist } from "./WishlistProvider";
export function WishlistButton({ productId, className = "" }: { productId: string; className?: string }) {
  const { has, toggle, hydrated } = useWishlist();
  const active = has(productId);
  return <button type="button" className={`wishlist-toggle ${active ? "is-active" : ""} ${className}`} aria-label={active ? "পছন্দের তালিকা থেকে সরান" : "পছন্দের তালিকায় যোগ করুন"} aria-pressed={active} disabled={!hydrated} onClick={() => toggle(productId)}><span aria-hidden="true">{active ? "♥" : "♡"}</span></button>;
}
