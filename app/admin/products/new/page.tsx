import { redirect } from "next/navigation";
import {
  getCatalogCategories,
  getCatalogSeries,
} from "../../../../lib/catalog-repository";
import { createProductAction } from "../actions";
import ProductForm from "../_components/ProductForm";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

type NewProductPageProps = {
  searchParams: Promise<{
    type?: string;
  }>;
};

export default async function NewProductPage({
  searchParams,
}: NewProductPageProps) {
  const params = await searchParams;

  if (params.type === "combo") {
    redirect("/admin/bundle-offers/new");
  }

  const spa = params.type === "spa";

  const [
    catalogCategories,
    catalogSeries,
  ] = await Promise.all([
    getCatalogCategories(),
    getCatalogSeries(),
  ]);

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>
            {spa ? "NEW SPA PRODUCT" : "NEW PRODUCT"}
          </p>

          <h1>
            {spa ? "新增 SPA 商品" : "新增一般商品"}
          </h1>

          <p>
            {spa ? "SPA 商品先以草稿建立，沿用 P-xxxx 編號。價格可留空。" : "建立一般商品主資料。系統會自動分配 P-xxxx 商品編號，內部資料庫 ID 保留自動產生。"}
          </p>
        </div>
      </header>

      <ProductForm
        action={createProductAction}
        submitLabel={spa ? "建立 SPA 草稿" : "建立一般商品"}
        key={spa ? "spa" : "retail"}
        initialSalesMode={spa ? "display_only" : "retail"}
        catalogCategories={catalogCategories}
        catalogSeries={catalogSeries}
      />
    </div>
  );
}
