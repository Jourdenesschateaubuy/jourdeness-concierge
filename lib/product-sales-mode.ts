export function validSpaAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= 2147483647;
}

export function spaAmount(mode: unknown, visible: unknown, amount: unknown): number | undefined {
  return mode === "display_only" && visible === true && validSpaAmount(amount) ? amount : undefined;
}

export function spaMoney(amount: number) {
  return "NT$" + amount.toLocaleString("en-US");
}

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
