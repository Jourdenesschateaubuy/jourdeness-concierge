import type { PoolClient } from "@neondatabase/serverless";
import type { OrderItemInput } from "./order-repository";

// G7.6B: shared primitives for server-side order validation.
export const MAX_ORDER_LINE_QUANTITY = 99;
export const MAX_ORDER_AMOUNT = 2147483647;

export class OrderValidationError extends Error {
  constructor(public readonly code: "INVALID_ORDER" | "UNAVAILABLE" | "PRICE_CHANGED", message: string) {
    super(message);
    this.name = "OrderValidationError";
  }
}

export function requireOrderId(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > MAX_ORDER_AMOUNT) {
    throw new OrderValidationError("INVALID_ORDER", "商品或優惠方案編號無效。");
  }
  return value;
}

export function requireOrderQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > MAX_ORDER_LINE_QUANTITY) {
    throw new OrderValidationError("INVALID_ORDER", "購買數量必須為 1 至 99 的整數。");
  }
  return value;
}

export function readOrderPrice(value: unknown): number {
  const amount = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_ORDER_AMOUNT) {
    throw new OrderValidationError("UNAVAILABLE", "商品或優惠方案尚未設定有效售價。");
  }
  return amount;
}

export function confirmOrderPrice(submitted: unknown, expected: number): void {
  if (typeof submitted !== "number" || !Number.isSafeInteger(submitted) || submitted !== expected) {
    throw new OrderValidationError("PRICE_CHANGED", "商品價格已更新，請重新確認購物車。");
  }
}

type OrderProductRow = {
  id: number; name: string; category: string; series: string;
  spa_price_public: boolean; sales_mode: string; status: string; sale_price_amount: number | string | null;
};

// Caller must use the same open transaction for validation and order insertion.
// FOR SHARE prevents concurrent changes to these product rows until commit.
export async function validateRetailOrderItems(client: PoolClient, items: readonly OrderItemInput[]): Promise<OrderItemInput[]> {
  if (!items.length) return [];
  const ids = new Set<number>();
  for (const item of items) {
    if (!item || (item.itemType !== undefined && item.itemType !== "product") || item.bundleOfferId != null) {
      throw new OrderValidationError("INVALID_ORDER", "單品訂單資料無效。");
    }
    const id = requireOrderId(item.productId);
    requireOrderQuantity(item.quantity);
    if (ids.has(id)) throw new OrderValidationError("INVALID_ORDER", "購物車含重複商品項目，請重新確認。");
    ids.add(id);
  }
  const result = await client.query<OrderProductRow>(
    `SELECT id, name, category, series, sales_mode, spa_price_public, status, sale_price_amount
       FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR SHARE`,
    [[...ids].sort((a,b) => a-b)]
  );
  const byId = new Map(result.rows.map(row => [Number(row.id), row]));
  return items.map(item => {
    const id = requireOrderId(item.productId);
    const product = byId.get(id);
    if (!product || product.status !== "active" ||
        !(product.sales_mode === "retail" ||
          (product.sales_mode === "display_only" && product.spa_price_public === true))) {
      throw new OrderValidationError("UNAVAILABLE", "購物車包含目前無法購買的商品。");
    }
    const unitPrice = readOrderPrice(product.sale_price_amount);
    confirmOrderPrice(item.unitPrice, unitPrice);
    return {
      itemType: "product", productId: id, name: product.name,
      quantity: requireOrderQuantity(item.quantity), unitPrice,
      detail: { category: product.category, series: product.series },
    };
  });
}
