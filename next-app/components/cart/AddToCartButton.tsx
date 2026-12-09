"use client";

import { useState } from "react";
import type { CartProduct } from "./CartProvider";
import { useCart } from "./CartProvider";

export function AddToCartButton({ product }: { product: CartProduct }) {
  const { addLine } = useCart();
  const [message, setMessage] = useState("");

  function handleAdd() {
    const added = addLine(product);
    setMessage(
      added
        ? "পণ্যটি কার্টে যোগ হয়েছে।"
        : "স্টক সীমা অতিক্রম হয়েছে অথবা পণ্যটি স্টকে নেই।"
    );
  }

  return (
    <div className="add-to-cart-wrap">
      <button
        className="store-primary-link add-to-cart-button"
        type="button"
        onClick={handleAdd}
        disabled={product.stock != null && product.stock < 1}
      >
        {product.stock != null && product.stock < 1
          ? "স্টক শেষ"
          : "কার্টে যোগ করুন"}
        <span aria-hidden="true">＋</span>
      </button>
      {message ? <p className="cart-action-message" role="status">{message}</p> : null}
    </div>
  );
}
