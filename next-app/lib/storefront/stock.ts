import type { Json } from "@/lib/supabase/database.types";

export type VariantStockProduct = {
  stock: number | null;
  variant_stock: Record<string, number> | null;
};

export function parseStringArray(value: Json | null): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function parseVariantStock(value: Json | null): Record<string, number> | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;

  const result: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value)) {
    const quantity = Number(raw);
    if (Number.isFinite(quantity)) result[key] = quantity;
  }
  return Object.keys(result).length ? result : null;
}

export function getAvailableStock(
  product: VariantStockProduct,
  size = "",
  color = ""
) {
  const variants = product.variant_stock;

  if (variants && typeof variants === "object") {
    const entries = Object.entries(variants);
    if (size || color) {
      const exactKey = `${size}|${color}`;
      if (exactKey in variants) {
        return Math.max(0, Number(variants[exactKey] ?? 0));
      }

      const matching = entries.filter(([key]) => {
        const [variantSize = "", variantColor = ""] = key.split("|");
        return (!size || variantSize === size) && (!color || variantColor === color);
      });

      if (matching.length) {
        return matching.reduce(
          (sum, [, quantity]) => sum + Math.max(0, Number(quantity ?? 0)),
          0
        );
      }
    }

    if (entries.length) {
      return entries.reduce(
        (sum, [, quantity]) => sum + Math.max(0, Number(quantity ?? 0)),
        0
      );
    }
  }

  return Math.max(0, Number(product.stock ?? 0));
}
