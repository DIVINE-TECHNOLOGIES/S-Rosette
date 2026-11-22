/** Format integer paise as an INR string, e.g. 49900 → "₹499". */
export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  const hasFraction = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/** Effective unit price for a variant (override wins, else product price). */
export function unitPrice(
  productPrice: number,
  variantOverride: number | null | undefined,
): number {
  return variantOverride ?? productPrice;
}
