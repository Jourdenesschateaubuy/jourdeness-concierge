import { spaAmount, spaMoney } from "../../../../lib/product-sales-mode";
import { NextResponse } from "next/server";
import {
  getCatalogCategories,
  getProductCatalogCategoryAssignments,
} from "../../../../lib/catalog-repository";
import { listDatabaseProducts } from "../../../../lib/product-repository";
import { getRetailLegacyContent } from "../../../../lib/storefront-core";
import { hasSpaPriceCopy, spaPublicText } from "../../../../lib/spa-public-copy";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const [
      databaseProducts,
      catalogCategories,
      productCategoryAssignments,
    ] = await Promise.all([
      listDatabaseProducts({
        includeInactive: true,
      }),
      getCatalogCategories({
        includeInactive: false,
      }),
      getProductCatalogCategoryAssignments(),
    ]);

    const categoryNameById =
      new Map(
        catalogCategories.map(
          (category) => [
            category.id,
            category.name,
          ]
        )
      );

    const categoryNamesByProductId =
      new Map<number, string[]>();

    for (
      const assignment
      of productCategoryAssignments
    ) {
      const categoryName =
        categoryNameById.get(
          assignment.categoryId
        );

      if (!categoryName) {
        continue;
      }

      const current =
        categoryNamesByProductId.get(
          assignment.productId
        ) ?? [];

      if (
        !current.includes(
          categoryName
        )
      ) {
        current.push(
          categoryName
        );
      }

      categoryNamesByProductId.set(
        assignment.productId,
        current
      );
    }

    const products = databaseProducts
      .filter((product) => product.status !== "inactive")
      .map((product) => {
        const amount = spaAmount(product.salesMode, product.spaPricePublic, product.salePriceAmount);
        const retail = product.salesMode === "retail";
        const text = (value: string | null | undefined) =>
          retail ? value : spaPublicText(value);
        const list = (values: string[] | undefined) =>
          retail ? values : (values ?? []).filter(value => !hasSpaPriceCopy(value));
        const categories = categoryNamesByProductId.get(product.id) ?? [];
        return {
          // Public allowlist; never spread database product objects.
          legacyContent: retail ? getRetailLegacyContent(product) : {},
          id: product.id,
          displayCode: product.displayCode,
          name: retail ? product.name : spaPublicText(product.name) || "SPA 專業保養商品",
          series: text(product.series) ?? "",
          storefrontCategory: text(product.storefrontCategory),
          salesMode: product.salesMode,
          status: product.status,
          sortOrder: product.sortOrder,
          image: product.image,
          gallery: product.gallery,
          description: text(product.description) ?? "",
          cardName: text(product.cardName),
          cardSubtitle: text(product.cardSubtitle),
          spec: text(product.spec),
          intro: text(product.intro),
          expiryNote: text(product.expiryNote),
          features: list(product.features),
          suitableFor: list(product.suitableFor),
          usage: text(product.usage),
          notice: text(product.notice),
          expandedInfo: retail ? product.expandedInfo : (product.expandedInfo ?? []).filter(
            item => !hasSpaPriceCopy(item.title) && !hasSpaPriceCopy(item.content)
          ),
          price: retail ? product.price : amount ? spaMoney(amount) : "",
          ...(amount ? { spaPricePublic: true, salePriceAmount: amount } : {}),
          ...(retail ? {
            salePriceAmount: product.salePriceAmount,
            originalPriceAmount: product.originalPriceAmount,
            originalPrice: product.originalPrice,
            promotionText: product.promotionText,
            priceNote: product.priceNote,
          } : {}),
          storefrontCategories: retail ? categories : categories.filter(
            value => !hasSpaPriceCopy(value)
          ),
          category: product.status === "coming_soon" ? "新品預告" : text(product.category) ?? "",
        };
      });

    return NextResponse.json(
      { products },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("[Jourdeness] storefront products API failed", error);

    return NextResponse.json(
      { products: [] },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
