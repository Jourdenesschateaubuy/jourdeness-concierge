import { NextResponse } from "next/server";
import { listDatabaseProducts } from "../../../../lib/product-repository";
import { isPublicBundleAllowed } from "../../../../lib/bundle-sales-policy";
import { getBundleCatalogCategoryAssignments } from "../../../../lib/catalog-repository";
import { listBundleOffers } from "../../../../lib/bundle-offer-repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const [bundleOffers, products, assignments] = await Promise.all([
      listBundleOffers(),
      listDatabaseProducts({ includeInactive: true }),
      getBundleCatalogCategoryAssignments({ activeOnly: true }),
    ]);
    const namesByOfferId = new Map<number, string[]>();
    for (const assignment of assignments) {
      const names = namesByOfferId.get(assignment.bundleOfferId) ?? [];
      names.push(assignment.categoryName);
      namesByOfferId.set(assignment.bundleOfferId, names);
    }
    const modeById = new Map(
      products.map(product => [product.id, product.salesMode] as const)
    );

    const publicBundleOffers = bundleOffers
      .filter((offer) =>
        (offer.status === "active" || offer.status === "coming_soon") &&
        isPublicBundleAllowed(offer, modeById)
      )
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          a.id - b.id
      );

    const projected = publicBundleOffers.map(offer => ({
          id: offer.id,
          name: offer.name,
          bundleType: offer.bundleType,
          unitLabel: offer.unitLabel,
          allowSameProduct: offer.allowSameProduct,
          coverImage: offer.coverImage,
          cardSubtitle: offer.cardSubtitle,
          cardOriginalPriceText: offer.cardOriginalPriceText,
          cardPriceText: offer.cardPriceText,
          storefrontCategory: offer.storefrontCategory,
          storefrontCategories: namesByOfferId.get(offer.id) ?? [],
          series: offer.series,
          spec: offer.spec,
          expiryNote: offer.expiryNote,
          intro: offer.intro,
          features: offer.features,
          expandedInfo: offer.expandedInfo.map(entry => ({ title: entry.title, content: entry.content })),
          suitableFor: offer.suitableFor,
          usage: offer.usage,
          gallery: offer.gallery,
          status: offer.status,
          sortOrder: offer.sortOrder,
          // Preview cards/details do not need purchasable item or plan data.
          items: offer.status === "active" ? offer.items.map(item => ({
            id: item.id,
            productId: item.productId,
            role: item.role,
            quantity: item.quantity,
            sortOrder: item.sortOrder,
            product: {
              id: item.product.id,
              displayCode: item.product.displayCode,
              name: item.product.name,
              image: item.product.image,
              price: item.product.price,
              status: item.product.status,
            },
          })) : [],
          plans: offer.status === "active" ? offer.plans.map(plan => ({
            id: plan.id,
            code: plan.code,
            label: plan.label,
            requiredQuantity: plan.requiredQuantity,
            buyQuantity: plan.buyQuantity,
            freeQuantity: plan.freeQuantity,
            priceAmount: plan.priceAmount,
            sortOrder: plan.sortOrder,
            gifts: plan.gifts.map(gift => ({
              id: gift.id,
              productId: gift.productId,
              name: gift.name,
              quantity: gift.quantity,
              unitLabel: gift.unitLabel,
              sortOrder: gift.sortOrder,
            })),
          })) : [],
        }));

    return NextResponse.json(
      {
        bundleOffers: projected.filter(offer => offer.status === "active"),
        previewBundleOffers: projected.filter(offer => offer.status === "coming_soon"),
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error(
      "[Jourdeness] storefront bundle offers API failed",
      error
    );

    return NextResponse.json(
      {
        bundleOffers: [],
        previewBundleOffers: [],
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
