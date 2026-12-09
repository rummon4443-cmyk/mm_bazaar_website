export function formatBDT(value: number | null | undefined) {
  const amount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);

  return `৳${formatted}`;
}
