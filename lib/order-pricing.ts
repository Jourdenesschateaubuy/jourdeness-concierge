import type { PoolClient } from "@neondatabase/serverless";
import type { OrderItemInput } from "./order-repository";
import { MAX_ORDER_AMOUNT, OrderValidationError, requireOrderQuantity, readOrderPrice, confirmOrderPrice, validateRetailOrderItems } from "./order-validation";
import { validateBundleOrderItems } from "./order-bundle-validation";

export const MAX_ORDER_LINES = 99;

// Caller must use an open transaction and persist only the returned values.
export async function validateAndPriceOrder(client: PoolClient, submitted: unknown, submittedTotal: unknown): Promise<{items: OrderItemInput[]; totalAmount: number}> {
  if (!Array.isArray(submitted) || submitted.length < 1 || submitted.length > MAX_ORDER_LINES) {
    throw new OrderValidationError("INVALID_ORDER", "訂單商品項目數量無效。");
  }
  const retail: OrderItemInput[] = [], bundles: OrderItemInput[] = [];
  for (const value of submitted) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new OrderValidationError("INVALID_ORDER", "訂單商品資料無效。");
    }
    const item = value as OrderItemInput;
    requireOrderQuantity(item.quantity);
    if (item.itemType === "bundle") bundles.push(item);
    else if (item.itemType === "product" || item.itemType === undefined) retail.push(item);
    else throw new OrderValidationError("INVALID_ORDER", "訂單商品類型無效。");
  }
  // Acquire bundle locks before standalone product locks, in a consistent order.
  const verifiedBundles = await validateBundleOrderItems(client, bundles);
  const verifiedRetail = await validateRetailOrderItems(client, retail);
  const items = [...verifiedRetail, ...verifiedBundles];
  let totalAmount = 0;
  for (const item of items) {
    const quantity = requireOrderQuantity(item.quantity);
    const unitPrice = readOrderPrice(item.unitPrice);
    const subtotal = quantity * unitPrice;
    if (!Number.isSafeInteger(subtotal) || subtotal > MAX_ORDER_AMOUNT - totalAmount) {
      throw new OrderValidationError("INVALID_ORDER", "訂單金額超出允許範圍。");
    }
    totalAmount += subtotal;
  }
  confirmOrderPrice(submittedTotal, totalAmount);
  return {items, totalAmount};
}
