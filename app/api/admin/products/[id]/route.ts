import { NextResponse } from "next/server";
import { isProductSalesMode } from "../../../../../lib/product-sales-mode";

import { hasValidAdminSession } from "../../../../../lib/admin-auth";
import {
  getDatabaseProduct,
  updateDatabaseProduct,
} from "../../../../../lib/product-repository";
import {
  extractPrimaryMoneyAmount,
  formatOriginalPriceText,
  formatStandardPriceText,
  normalizeMoneyAmount,
} from "../../../../../lib/product-pricing";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type ExpandedInfoItem = {
  title: string;
  content: string;
};

const editableStringFields = [
  "name",
  "sku",
  "originalPrice",
  "price",
  "priceNote",
  "promotionText",
  "status",
  "category",
  "storefrontCategory",
  "series",
  "image",
  "spec",
  "description",
  "intro",
  "cardName",
  "cardSubtitle",
  "expiryNote",
  "usage",
  "notice",
] as const;

const editableStringArrayFields = [
  "features",
  "suitableFor",
  "gallery",
] as const;

const validStatuses = new Set([
  "active",
  "inactive",
  "coming_soon",
  "sold_out",
]);

async function readProductId(context: RouteContext) {
  const params = await context.params;
  const productId = Number(params.id);

  if (
    !Number.isInteger(productId) ||
    productId <= 0
  ) {
    return null;
  }

  return productId;
}

function cleanStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return null;
  }

  if (
    value.some((item) => typeof item !== "string")
  ) {
    return null;
  }

  return Array.from(
    new Set(
      value
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

function cleanExpandedInfo(
  value: unknown
): ExpandedInfoItem[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const result: ExpandedInfoItem[] = [];

  for (const item of value) {
    if (
      !item ||
      typeof item !== "object"
    ) {
      return null;
    }

    const record =
      item as Record<string, unknown>;

    if (
      typeof record.title !== "string" ||
      typeof record.content !== "string"
    ) {
      return null;
    }

    const title = record.title.trim();
    const content = record.content.trim();

    if (!title && !content) {
      continue;
    }

    result.push({
      title,
      content,
    });
  }

  return result;
}

export async function GET(
  _request: Request,
  context: RouteContext
) {
  if (!(await hasValidAdminSession())) {
    return NextResponse.json(
      {
        error: "尚未登入管理後台",
      },
      {
        status: 401,
      }
    );
  }

  const productId =
    await readProductId(context);

  if (!productId) {
    return NextResponse.json(
      {
        error: "商品編號不正確",
      },
      {
        status: 400,
      }
    );
  }

  const product =
    await getDatabaseProduct(productId);

  if (!product) {
    return NextResponse.json(
      {
        error: "找不到商品",
      },
      {
        status: 404,
      }
    );
  }

  return NextResponse.json({
    product,
  });
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  if (!(await hasValidAdminSession())) {
    return NextResponse.json(
      {
        error: "尚未登入管理後台",
      },
      {
        status: 401,
      }
    );
  }

  const productId =
    await readProductId(context);

  if (!productId) {
    return NextResponse.json(
      {
        error: "商品編號不正確",
      },
      {
        status: 400,
      }
    );
  }

  const existingProduct =
    await getDatabaseProduct(productId);

  if (!existingProduct) {
    return NextResponse.json(
      {
        error: "找不到商品",
      },
      {
        status: 404,
      }
    );
  }

  let body: Record<string, unknown>;

  try {
    body =
      (await request.json()) as Record<
        string,
        unknown
      >;
  } catch {
    return NextResponse.json(
      {
        error:
          "送出的商品資料格式不正確",
      },
      {
        status: 400,
      }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "商品資料格式不正確" }, { status: 400 });
  }
  if ("salesMode" in body && !isProductSalesMode(body.salesMode)) {
    return NextResponse.json({ error: "商品銷售模式不正確" }, { status: 400 });
  }
  // UX11: never change an existing record between retail and private-price SPA.
  if (isProductSalesMode(body.salesMode) && body.salesMode !== existingProduct.salesMode) {
    return NextResponse.json({ error: "不可直接切換既有商品銷售模式；請建立對應類型的商品。" }, { status: 409 });
  }
  const effectiveMode = isProductSalesMode(body.salesMode) ? body.salesMode : existingProduct.salesMode;
  const nextProduct = {
    ...existingProduct,
    salesMode: isProductSalesMode(body.salesMode) ? body.salesMode : undefined,
  } as Record<string, unknown>;

  if (effectiveMode === "display_only") {
    nextProduct.spaPricePublic = undefined;
    if (["price","originalPrice","priceNote","promotionText","salePriceAmount","originalPriceAmount","spaPricePublic"].some(k => k in body)) {
      return NextResponse.json({error: "請至商品管理設定 SPA 價格。"}, {status: 400});
    }
  }
  for (const field of editableStringFields) {
    if (!(field in body)) continue;

    const value = body[field];

    if (field === "status") {
      if (
        typeof value !== "string" ||
        !validStatuses.has(value)
      ) {
        return NextResponse.json(
          {
            error: "商品狀態不正確",
          },
          {
            status: 400,
          }
        );
      }

      nextProduct[field] = value;
      continue;
    }

    if (value === null) {
      nextProduct[field] = null;
      continue;
    }

    if (typeof value !== "string") {
      return NextResponse.json(
        {
          error: `${field} 的資料格式不正確`,
        },
        {
          status: 400,
        }
      );
    }

    nextProduct[field] = value.trim();
  }

  for (
    const field of editableStringArrayFields
  ) {
    if (!(field in body)) continue;

    const value = cleanStringArray(
      body[field]
    );

    if (!value) {
      return NextResponse.json(
        {
          error: `${field} 的資料格式不正確`,
        },
        {
          status: 400,
        }
      );
    }

    nextProduct[field] =
      field === "gallery"
        ? value.slice(0, 8)
        : value;
  }

  for (const field of ["salePriceAmount", "originalPriceAmount"] as const) {
    if (!(field in body)) continue;

    const value = body[field];

    if (value === null || value === "") {
      nextProduct[field] = null;
      continue;
    }

    const amount = normalizeMoneyAmount(value);

    if (!amount) {
      return NextResponse.json(
        { error: `${field} 必須是大於 0 的整數` },
        { status: 400 }
      );
    }

    nextProduct[field] = amount;
  }

  if ("price" in body && !("salePriceAmount" in body)) {
    nextProduct.salePriceAmount =
      extractPrimaryMoneyAmount(
        String(nextProduct.price ?? "")
      );
  }

  if ("originalPrice" in body && !("originalPriceAmount" in body)) {
    nextProduct.originalPriceAmount = extractPrimaryMoneyAmount(
      String(nextProduct.originalPrice ?? "")
    );
  }

  if ("priceNote" in body && !("promotionText" in body)) {
    nextProduct.promotionText = String(nextProduct.priceNote ?? "").trim();
  }

  if ("promotionText" in body && !("priceNote" in body)) {
    nextProduct.priceNote = String(nextProduct.promotionText ?? "").trim();
  }

  if ("expandedInfo" in body) {
    const expandedInfo =
      cleanExpandedInfo(body.expandedInfo);

    if (!expandedInfo) {
      return NextResponse.json(
        {
          error:
            "expandedInfo 的資料格式不正確",
        },
        {
          status: 400,
        }
      );
    }

    nextProduct.expandedInfo =
      expandedInfo;
  }

  // G7.6F-4B-3: validate explicitly edited prices.
  if ("price" in body && String(body.price ?? "").trim() &&
      !extractPrimaryMoneyAmount(String(body.price)) &&
      (nextProduct.status === "active" || effectiveMode === "display_only")) {
    return NextResponse.json({ error: "售價必須為有效正整數金額。" }, { status: 400 });
  }

  if ("originalPrice" in body && String(body.originalPrice ?? "").trim() &&
      !extractPrimaryMoneyAmount(String(body.originalPrice))) {
    return NextResponse.json({ error: "原價必須為有效正整數金額。" }, { status: 400 });
  }

  if ("salePriceAmount" in body && "price" in body &&
      normalizeMoneyAmount(nextProduct.salePriceAmount) !==
        extractPrimaryMoneyAmount(String(body.price ?? ""))) {
    return NextResponse.json({ error: "售價文字與金額不一致。" }, { status: 400 });
  }

  if ("originalPriceAmount" in body && "originalPrice" in body &&
      normalizeMoneyAmount(nextProduct.originalPriceAmount) !==
        extractPrimaryMoneyAmount(String(body.originalPrice ?? ""))) {
    return NextResponse.json({ error: "原價文字與金額不一致。" }, { status: 400 });
  }

  const salePriceAmount =
    normalizeMoneyAmount(
      nextProduct.salePriceAmount
    );

  if (salePriceAmount) {
    nextProduct.salePriceAmount =
      salePriceAmount;

    nextProduct.price =
      formatStandardPriceText(
        salePriceAmount,
        String(nextProduct.category ?? "")
      );
  }

  if (effectiveMode === "retail" &&
      nextProduct.status === "active" && !salePriceAmount) {
    return NextResponse.json({ error: "上架商品必須設定有效售價。" }, { status: 400 });
  }

  if (!salePriceAmount) {
    nextProduct.salePriceAmount = null;
    if ("salePriceAmount" in body || effectiveMode === "display_only") {
      nextProduct.price = "";
    }
  }

  const originalPriceAmount = normalizeMoneyAmount(
    nextProduct.originalPriceAmount
  );
  nextProduct.originalPriceAmount = originalPriceAmount ?? null;
  nextProduct.originalPrice = formatOriginalPriceText(originalPriceAmount);
  nextProduct.promotionText = String(
    nextProduct.promotionText ?? nextProduct.priceNote ?? ""
  ).trim();
  nextProduct.priceNote = nextProduct.promotionText;

  if (
    !String(nextProduct.name ?? "").trim()
  ) {
    return NextResponse.json(
      {
        error: "商品名稱不能空白",
      },
      {
        status: 400,
      }
    );
  }

  if (
    (effectiveMode === "retail" && !String(nextProduct.price ?? "").trim()) ||
    (effectiveMode === "retail" && existingProduct.salesMode === "display_only" && !salePriceAmount) ||
    (effectiveMode === "display_only" && Boolean(String(nextProduct.price ?? "").trim()) && !salePriceAmount)
  ) {
    return NextResponse.json(
      {
        error: "商品售價不能空白",
      },
      {
        status: 400,
      }
    );
  }

  const previousImage =
    typeof existingProduct.image === "string"
      ? existingProduct.image
      : "";

  const nextImage =
    typeof nextProduct.image === "string"
      ? nextProduct.image
      : "";

  await updateDatabaseProduct(
    productId,
    nextProduct as Parameters<
      typeof updateDatabaseProduct
    >[1]
  );

  const updatedProduct =
    await getDatabaseProduct(productId);


  return NextResponse.json({
    product: updatedProduct,
    message: "商品已儲存",
  });
}
