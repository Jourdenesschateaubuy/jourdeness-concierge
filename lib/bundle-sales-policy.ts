import type { BundleOffer } from "./bundle-offer-repository";
import type { ProductSalesMode } from "./product-sales-mode";

/**
 * G7.4B: Fail-closed public bundle sales policy.
 */
export function isPublicBundleAllowed(
  offer: BundleOffer,
  modeById: ReadonlyMap<number, ProductSalesMode>
): boolean {
  const allowedProduct = (id: number) =>
    Number.isSafeInteger(id) &&
    id > 0 &&
    modeById.get(id) === "retail";

  if (!offer.items.length || !offer.plans.length) {
    return false;
  }

  if (!offer.items.every(item =>
    allowedProduct(item.productId) &&
    item.product.id === item.productId
  )) {
    return false;
  }

  for (const plan of offer.plans) {
    for (const gift of plan.gifts) {
      if (
        gift.productId != null &&
        !allowedProduct(gift.productId)
      ) {
        return false;
      }
    }
  }

  return true;
}
