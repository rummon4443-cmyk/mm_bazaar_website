export type VariantStockProduct = {
  stock: number | null;
  variant_stock: Record<string, number> | null;
};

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
