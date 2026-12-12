import { NextResponse } from "next/server";
import { createOrder, type OrderItemInput } from "@/lib/order-repository";
import { OrderValidationError } from "@/lib/order-validation";

export async function POST(request: Request) {
  // V4 Sandbox Order API Guard
  if (process.env.JOURDENESS_DEV_SANDBOX === "true") {
    return NextResponse.json({ ok: false, error: "Sandbox: order creation disabled." }, { status: 403 });
  }
  try {
    let raw: unknown;
    try { raw = await request.json(); } catch {
      throw new OrderValidationError("INVALID_ORDER", "訂單資料格式無效。");
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new OrderValidationError("INVALID_ORDER", "訂單資料格式無效。");
    }
    const body = raw as Record<string, unknown>;
    function text(key: string, required = false) {
      const value = body[key];
      if (value == null && !required) return "";
      if (typeof value !== "string" || (required && !value.trim()) || value.length > 4000) {
        throw new OrderValidationError("INVALID_ORDER", "訂單聯絡資料不完整或格式無效。");
      }
      return value.trim();
    }
    const orderNumber = text("orderNumber", true);
    const customerName = text("customerName", true);
    const lineId = text("lineId"), lineUserId = text("lineUserId"), phone = text("phone");
    const address = text("address", true);
    const deliveryMethod = text("deliveryMethod", true);
    if ((!lineId && !lineUserId && !phone) || deliveryMethod !== "宅配" || !Array.isArray(body.items) || !body.items.length || body.items.length > 99 || typeof body.totalAmount !== "number" || !Number.isSafeInteger(body.totalAmount)) {
      throw new OrderValidationError("INVALID_ORDER", "訂單資料不完整或格式無效。");
    }
    const order = await createOrder({
      orderNumber, customerName, lineId, lineUserId, phone, address, deliveryMethod,
      lineDisplayName: text("lineDisplayName"), note: text("note"),
      totalAmount: body.totalAmount, items: body.items as OrderItemInput[],
    });
    return NextResponse.json({ ok: true, order });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json({ ok: false, code: error.code, error: error.message },
        { status: error.code === "INVALID_ORDER" ? 400 : 409 });
    }
    return NextResponse.json({ ok: false, error: "建立訂單失敗，請稍後再試。" }, { status: 500 });
  }
}
