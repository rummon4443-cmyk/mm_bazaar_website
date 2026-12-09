"use client";

import { useState } from "react";
import { getAvailableStock } from "@/lib/storefront/stock";
import type { CartProduct } from "./CartProvider";
import { useCart } from "./CartProvider";

type AddToCartProduct = CartProduct & {
  variant_stock: Record<string, number> | null;
};

export function AddToCartButton({
  product,
  sizes = [],
  colors = [],
}: {
  product: AddToCartProduct;
  sizes?: string[] | null;
  colors?: string[] | null;
}) {
  const { addLine } = useCart();
  const availableSizes = sizes ?? [];
  const availableColors = colors ?? [];
  const [selectedSize, setSelectedSize] = useState(availableSizes[0] ?? "");
  const [selectedColor, setSelectedColor] = useState(availableColors[0] ?? "");
  const [message, setMessage] = useState("");
  const availableStock = getAvailableStock(
    product,
    selectedSize,
    selectedColor
  );

  function handleAdd() {
    const added = addLine(
      { ...product, stock: availableStock },
      selectedSize,
      selectedColor
    );
    setMessage(
      added
        ? "পণ্যটি কার্টে যোগ হয়েছে।"
        : "নির্বাচিত ভ্যারিয়েন্ট স্টকে নেই বা স্টক সীমা পূর্ণ হয়েছে।"
    );
  }

  return (
    <div className="add-to-cart-wrap">
      {availableSizes.length || availableColors.length ? (
        <div className="product-variant-fields">
          {availableSizes.length ? (
            <label>
              সাইজ
              <select value={selectedSize} onChange={(event) => { setSelectedSize(event.target.value); setMessage(""); }}>
                {availableSizes.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
          ) : null}
          {availableColors.length ? (
            <label>
              রং
              <select value={selectedColor} onChange={(event) => { setSelectedColor(event.target.value); setMessage(""); }}>
                {availableColors.map((color) => <option key={color} value={color}>{color}</option>)}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      <p className="product-stock-note">
        {availableStock > 0 ? `স্টকে আছে: ${availableStock}টি` : "নির্বাচিত ভ্যারিয়েন্ট স্টকে নেই"}
      </p>
      <button
        className="store-primary-link add-to-cart-button"
        type="button"
        onClick={handleAdd}
        disabled={availableStock < 1}
      >
        {availableStock < 1 ? "স্টক শেষ" : "কার্টে যোগ করুন"}
        <span aria-hidden="true">＋</span>
      </button>
      {message ? <p className="cart-action-message" role="status">{message}</p> : null}
    </div>
  );
}
