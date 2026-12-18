"use server";

import {
  replaceProductCatalogCategories,
} from "../../../lib/catalog-repository";
import { revalidatePath } from "next/cache";
import { validateProductSalesMode, type ProductSalesMode } from "../../../lib/product-sales-mode";
import { redirect } from "next/navigation";
import { hasValidAdminSession } from "../../../lib/admin-auth";

import {
  createDatabaseProduct,
  deleteDatabaseProduct,
  getDatabaseProduct,
  updateDatabaseProduct,
  updateDatabaseProductPartial,
  updateProductSortOrders,
  updateProductStatus,
  type ProductStatus,
  type ProductWriteInput,
} from "../../../lib/product-repository";

import {

  formatOriginalPriceText,
  formatStandardPriceText,
  normalizeMoneyAmount,
} from "../../../lib/product-pricing";

const VALID_STATUSES: ProductStatus[] = [
  "active",
  "inactive",
  "coming_soon",
  "sold_out",
];

async function requireAdmin() {
  if (!(await hasValidAdminSession())) {
    redirect("/admin-login");
  }
}

function stringValue(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function optionalString(formData: FormData, name: string) {
  const value = stringValue(formData, name);
  return value || undefined;
}

function stringValues(formData: FormData, name: string) {
  return formData
    .getAll(name)
    .map((value) => String(value).trim())
    .filter(Boolean);
}

function expandedInfoValues(formData: FormData) {
  const titles = formData
    .getAll("expandedInfoTitle")
    .map((value) => String(value).trim());

  const contents = formData
    .getAll("expandedInfoContent")
    .map((value) => String(value).trim());

  const length = Math.max(titles.length, contents.length);

  return Array.from({ length }, (_, index) => ({
    title: titles[index] ?? "",
    content: contents[index] ?? "",
  })).filter((item) => item.title && item.content);
}

function parseStatus(value: string): ProductStatus {
  return VALID_STATUSES.includes(value as ProductStatus)
    ? (value as ProductStatus)
    : "active";
}

function parseSortOrder(value: string) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : 0;
}

function catalogCategoryIdsFromForm(
  formData: FormData
) {
  return Array.from(
    new Set(
      formData
        .getAll("catalogCategoryIds")
        .map((value) =>
          Number(String(value))
        )
        .filter(
          (value) =>
            Number.isInteger(value) &&
            value > 0
        )
    )
  );
}

function requestedSalesMode(formData: FormData) {
  return validateProductSalesMode(formData.has("salesMode") ? formData.get("salesMode") : undefined);
}

function guardSalesModeActivation(mode: ProductSalesMode | undefined, existing?: ProductSalesMode) {
  // UX11: new SPA records are allowed, but converting existing items is intentionally blocked.
  if (existing !== undefined && mode !== undefined && mode !== existing) {
    throw new Error("不可直接切換既有商品銷售模式；請建立對應類型的商品。");
  }
}

function productInputFromForm(
  formData: FormData,
  existingMode?: ProductSalesMode
): ProductWriteInput {
  const salesMode = requestedSalesMode(formData);
  guardSalesModeActivation(salesMode, existingMode);
  const effectiveMode = salesMode ?? existingMode ?? "retail";
  const name = stringValue(formData, "name");
  const category = stringValue(formData, "category") || "未分類";
  const image = stringValue(formData, "image");
  const rawSalePrice = stringValue(formData, "price");
  const rawOriginalPrice = stringValue(formData, "originalPrice");
  const promotionText = optionalString(formData, "priceNote");
  const storefrontCategory = optionalString(
    formData,
    "storefrontCategory"
  );
  const status = parseStatus(stringValue(formData, "status"));
  const salePriceAmount =
    normalizeMoneyAmount(rawSalePrice);
  const originalPriceAmount = normalizeMoneyAmount(rawOriginalPrice);
  if (rawOriginalPrice && !originalPriceAmount) throw new Error("原價請填入大於 0 的整數");

  if (!name) throw new Error("商品名稱不能空白");
  if (!category) throw new Error("商品分類不能空白");
  if (!image) throw new Error("商品圖片路徑不能空白");

  // Frontend category is optional.

  if (!salePriceAmount && (effectiveMode === "retail" || rawSalePrice)) {
    throw new Error("售價請填入大於 0 的整數");
  }

  const price = salePriceAmount ? (effectiveMode === "display_only" ? String(salePriceAmount) : formatStandardPriceText(salePriceAmount, category)) : "";

  return {
    salesMode,
    spaPricePublic: effectiveMode === "display_only" && !!salePriceAmount && formData.get("spaPricePublic") === "yes",
    sku: optionalString(formData, "sku"),
    name,
    category,
    series: stringValue(formData, "series"),
    storefrontCategory,
    salePriceAmount,
    originalPriceAmount,
    promotionText,
    originalPrice: formatOriginalPriceText(originalPriceAmount),
    price,
    image,
    description: stringValue(formData, "description"),
    cardName: stringValue(formData, "name"),
    cardSubtitle: optionalString(formData, "cardSubtitle"),
    spec: optionalString(formData, "spec"),
    intro: optionalString(formData, "intro"),
    priceNote: promotionText,
    expiryNote: optionalString(formData, "expiryNote"),
    internalExpiryDate: optionalString(formData, "internalExpiryDate"),
    features: stringValues(formData, "features"),
    suitableFor: stringValues(formData, "suitableFor"),
    usage: optionalString(formData, "usage"),
    notice: optionalString(formData, "notice"),
    gallery: stringValues(formData, "gallery"),
    expandedInfo: expandedInfoValues(formData),

    status,
    sortOrder: parseSortOrder(stringValue(formData, "sortOrder")),
  };
}

export async function createProductAction(formData: FormData) {
  await requireAdmin();

  const input = productInputFromForm(formData);
  // Fail closed: new SPA records always start inactive, even for crafted requests.
  if (input.salesMode === "display_only") input.status = "inactive";
  const product = await createDatabaseProduct(input);

  await replaceProductCatalogCategories(
    product.id,
    catalogCategoryIdsFromForm(formData),
    stringValue(formData, "storefrontCategory")
  );

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
  redirect(`/admin/products/${product.id}/edit?saved=created`);
}

export async function changeProductStatusValueAction(
  id: number,
  status: ProductStatus
) {
  await requireAdmin();

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !VALID_STATUSES.includes(status)
  ) {
    throw new Error("商品狀態資料無效。");
  }

  await updateProductStatus(
    id,
    status
  );

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
}

export async function updateProductAction(formData: FormData) {
  await requireAdmin();

  const id = Number(stringValue(formData, "id"));

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("商品 ID 無效");
  }

  const existingProduct = await getDatabaseProduct(id);

  if (!existingProduct) {
    throw new Error("找不到這筆商品");
  }

  const input = productInputFromForm(formData, existingProduct.salesMode);

  const product = await updateDatabaseProduct(id, input);

  if (!product) {
    throw new Error("找不到這筆商品");
  }

  await replaceProductCatalogCategories(
    id,
    catalogCategoryIdsFromForm(formData),
    stringValue(formData, "storefrontCategory")
  );


  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath(`/admin/products/${id}/edit`);

  redirect(`/admin/products/${id}/edit?saved=updated#save-status`);
}

export async function updateProductEditorAction(
  formData: FormData
) {
  await requireAdmin();

  const id = Number(stringValue(formData, "id"));
  const editorTab = stringValue(formData, "editorTab");

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("商品 ID 無效");
  }

  const existingProduct = await getDatabaseProduct(id);

  if (!existingProduct) {
    throw new Error("找不到這筆商品");
  }

  if (editorTab === "detail") {
    const category = stringValue(formData, "category") || existingProduct.category;
    const storefrontCategory = stringValue(
      formData,
      "storefrontCategory"
    );

    // Keep the existing internal category when no storefront category is chosen.

    // Frontend category is optional.

    const product = await updateDatabaseProductPartial(id, {
      category,
      storefrontCategory,
      series: stringValue(formData, "series"),
      spec: stringValue(formData, "spec"),
      intro: stringValue(formData, "intro"),
      expiryNote: stringValue(formData, "expiryNote"),
      features: stringValues(formData, "features"),
      suitableFor: stringValues(formData, "suitableFor"),
      usage: stringValue(formData, "usage"),
      gallery: stringValues(formData, "gallery"),
      expandedInfo: expandedInfoValues(formData),
    });

    if (!product) {
      throw new Error("找不到這筆商品");
    }

    await replaceProductCatalogCategories(
      id,
      catalogCategoryIdsFromForm(formData),
      storefrontCategory
    );
  } else {
    const name = stringValue(formData, "name");
    const image = stringValue(formData, "image");
    const rawSalePrice = stringValue(formData, "price");
    const salePriceAmount = normalizeMoneyAmount(rawSalePrice);
    const originalPriceAmount = normalizeMoneyAmount(
      stringValue(formData, "originalPrice")
    );
    if (stringValue(formData, "originalPrice") && !originalPriceAmount) throw new Error("原價請填入大於 0 的整數");
    const promotionText = optionalString(formData, "priceNote");
    const nextStatus = parseStatus(stringValue(formData, "status"));
    const salesMode = requestedSalesMode(formData);
    guardSalesModeActivation(salesMode, existingProduct.salesMode);
    const effectiveMode = salesMode ?? existingProduct.salesMode;

    if (!name) {
      throw new Error("商品名稱不能空白");
    }

    if (!rawSalePrice && effectiveMode === "retail") {
      throw new Error(
        "售價／前台顯示文字不能空白"
      );
    }

    if (
      !salePriceAmount &&
      (effectiveMode === "retail" ? (nextStatus === "active" || existingProduct.salesMode === "display_only") : Boolean(rawSalePrice))
    ) {
      throw new Error(
        "上架商品的售價請填入大於 0 的整數"
      );
    }

    if (!image) {
      throw new Error("商品圖片路徑不能空白");
    }

    if (
      nextStatus === "active" &&
      existingProduct.status !== "active" &&
      !existingProduct.storefrontCategory
    ) {
      throw new Error(
        "無法上架：請先在商品管理設定中指定前台主分類。"
      );
    }

    const product = await updateDatabaseProductPartial(id, {
      salesMode,
      spaPricePublic: effectiveMode === "display_only" && !!salePriceAmount && formData.get("spaPricePublic") === "yes",
      name,
      ...(effectiveMode === "display_only" && formData.has("cardSubtitle")
        ? { cardSubtitle: stringValue(formData, "cardSubtitle") } : {}),
      originalPriceAmount: originalPriceAmount ?? null,
      originalPrice: formatOriginalPriceText(originalPriceAmount) ?? "",
      promotionText: promotionText ?? null,
      ...(salePriceAmount
        ? {
            salePriceAmount,
            price: effectiveMode === "display_only" ? String(salePriceAmount) : formatStandardPriceText(
              salePriceAmount,
              existingProduct.category
            ),
          }
        : {
            price: rawSalePrice,
            salePriceAmount: null,
          }),
      image,
      gallery: stringValues(formData, "gallery"),
      priceNote: promotionText ?? "",
      status: nextStatus,
    });

    if (!product) {
      throw new Error("找不到這筆商品");
    }

  }

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath(`/admin/products/${id}/edit`);

  const safeTab =
    editorTab === "detail"
      ? editorTab
      : "card";

  redirect(
    `/admin/products/${id}/edit?saved=updated&tab=${safeTab}#save-status`
  );
}

export async function deleteProductAction(formData: FormData) {
  await requireAdmin();

  const id = Number(stringValue(formData, "id"));

  if (!Number.isInteger(id) || id <= 0) {
    return;
  }

  const existingProduct = await getDatabaseProduct(id);

  if (!existingProduct) {
    return;
  }

  const deleted = await deleteDatabaseProduct(id);

  if (!deleted) {
    throw new Error("商品刪除失敗");
  }


  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
}
export async function saveProductSortOrderAction(
  items: Array<{
    id: number;
    sortOrder: number;
  }>
) {
  await requireAdmin();

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("缺少商品排序資料");
  }

  const normalizedItems = items.map((item) => {
    const id = Number(item.id);
    const sortOrder = Number(item.sortOrder);

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !Number.isInteger(sortOrder) ||
      sortOrder <= 0
    ) {
      throw new Error("商品排序資料無效");
    }

    return {
      id,
      sortOrder,
    };
  });

  await updateProductSortOrders(normalizedItems);

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
}
