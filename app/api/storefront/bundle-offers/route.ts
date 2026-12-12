import { NextResponse } from "next/server";
import { listDatabaseProducts } from "../../../../lib/product-repository";
import { isPublicBundleAllowed } from "../../../../lib/bundle-sales-policy";
import { listBundleOffers } from "../../../../lib/bundle-offer-repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const bundleOffers = await listBundleOffers();
    const products = await listDatabaseProducts({ includeInactive: true });
    const modeById = new Map(
      products.map(product => [product.id, product.salesMode] as const)
    );

    const activeBundleOffers = bundleOffers
      .filter((offer) =>
        offer.status === "active" &&
        isPublicBundleAllowed(offer, modeById)
      )
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          a.id - b.id
      );

    return NextResponse.json(
      {
        bundleOffers: activeBundleOffers.map(offer => ({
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
          items: offer.items.map(item => ({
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
          })),
          plans: offer.plans.map(plan => ({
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
          })),
        })),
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
