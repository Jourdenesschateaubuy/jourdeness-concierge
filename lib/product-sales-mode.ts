export type ProductSalesMode = "retail" | "display_only";

export function isProductSalesMode(value: unknown): value is ProductSalesMode {
  return value === "retail" || value === "display_only";
}

export function readProductSalesMode(value: unknown): ProductSalesMode {
  return value === "retail" ? "retail" : "display_only";
}

export function validateProductSalesMode(value: unknown): ProductSalesMode | undefined {
  if (value === undefined) return undefined;
  if (!isProductSalesMode(value)) throw new Error("Invalid product sales mode.");
  return value;
}
