import {
  getCatalogCategories,
  getCatalogSeries,
  getProductCatalogCategoryAssignments,
  getBundleCatalogCategoryAssignments,
} from "../../../lib/catalog-repository";
import {
  listDatabaseProducts,
} from "../../../lib/product-repository";
import { listBundleOffers } from "../../../lib/bundle-offer-repository";
import CategoryManager from "./_components/CategoryManager";
import styles from "../admin.module.css";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const [
    categories,
    series,
    products,
    productCategoryAssignments,
    bundleOffers,
    bundleCategoryAssignments,
  ] = await Promise.all([
    getCatalogCategories({
      includeInactive: true,
      includeCounts: true,
    }),
    getCatalogSeries({
      includeInactive: true,
      includeCounts: true,
    }),
    listDatabaseProducts({
      includeInactive: true,
    }),
    getProductCatalogCategoryAssignments(),
    listBundleOffers(),
    getBundleCatalogCategoryAssignments(),
  ]);

  const categoryIdsByProductId =
    new Map<number, number[]>();

  for (const assignment of productCategoryAssignments) {
    const current =
      categoryIdsByProductId.get(
        assignment.productId
      ) ?? [];

    current.push(assignment.categoryId);

    categoryIdsByProductId.set(
      assignment.productId,
      current
    );
  }

  const categoryIdsByBundleId = new Map<number, number[]>();
  for (const assignment of bundleCategoryAssignments) {
    const ids = categoryIdsByBundleId.get(assignment.bundleOfferId) ?? [];
    ids.push(assignment.categoryId);
    categoryIdsByBundleId.set(assignment.bundleOfferId, ids);
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>CATALOG STRUCTURE</p>
          <h1>分類與細項管理</h1>
          <p>依 01、02、03 排列前台分類；系列自動分配 S-xxx 編號，可新增、改名、停用、拖曳與安全刪除。</p>
        </div>
        <span className={styles.statusBadge}>可編輯</span>
      </header>

      <CategoryManager
        categories={categories}
        series={series}
        products={[
          ...products.map((product) => ({
          targetType: "product" as const,
          id: product.id,
          displayCode: product.displayCode,
          name: product.name,
          category: product.category,
          storefrontCategory:
            product.storefrontCategory ?? "",
          catalogCategoryIds:
            categoryIdsByProductId.get(product.id) ?? [],
          series: product.series,
          status: product.status,
        })),
        ...bundleOffers.map(offer => ({
          targetType: "bundle_offer" as const,
          id: offer.id,
          displayCode: `Bundle #${offer.id}`,
          name: offer.name,
          category: offer.storefrontCategory ?? "",
          storefrontCategory: offer.storefrontCategory ?? "",
          catalogCategoryIds: categoryIdsByBundleId.get(offer.id) ?? [],
          series: offer.series ?? "",
          status: offer.status,
        })),
        ]}
      />
    </div>
  );
}
