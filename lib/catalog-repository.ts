import { dbQuery, withDbClient } from "./db";

export type CatalogCategory = {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  seriesCount?: number;
};

export type CatalogSeries = {
  id: number;
  // Storefront 的靜態備援系列沒有管理用編號；資料庫系列仍會提供 S-xxx。
  displayCode?: string;
  categoryId: number;
  categoryName: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
};

type CategoryRow = {
  id: number | string;
  name: string;
  sort_order: number;
  is_active: boolean;
  product_count?: number | string;
  series_count?: number | string;
};

type SeriesRow = {
  id: number | string;
  display_code?: string | null;
  category_id: number | string;
  category_name: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  product_count?: number | string;
};

function mapCategory(row: CategoryRow): CatalogCategory {
  return {
    id: Number(row.id),
    name: row.name,
    sortOrder: Number(row.sort_order),
    isActive: row.is_active,
    productCount: Number(row.product_count ?? 0),
    seriesCount: Number(row.series_count ?? 0),
  };
}

function mapSeries(row: SeriesRow): CatalogSeries {
  return {
    id: Number(row.id),
    displayCode:
      row.display_code?.trim() ||
      `S-${String(Number(row.id)).padStart(3, "0")}`,
    categoryId: Number(row.category_id),
    categoryName: row.category_name,
    name: row.name,
    sortOrder: Number(row.sort_order),
    isActive: row.is_active,
    productCount: Number(row.product_count ?? 0),
  };
}

export async function getCatalogCategories(options?: {
  includeInactive?: boolean;
  includeCounts?: boolean;
}) {
  const includeInactive = options?.includeInactive ?? false;
  const includeCounts = options?.includeCounts ?? false;

  const result = await dbQuery<CategoryRow>(`
    SELECT
      c.id,
      c.name,
      c.sort_order,
      c.is_active,
      ${
        includeCounts
          ? `(SELECT COUNT(*) FROM catalog_series s WHERE s.category_id = c.id)::int AS series_count,
             (SELECT COUNT(DISTINCT pcc.product_id)
                FROM product_catalog_categories pcc
                WHERE pcc.category_id = c.id)::int AS product_count`
          : `0::int AS series_count,
             0::int AS product_count`
      }
    FROM catalog_categories c
    ${includeInactive ? "" : "WHERE c.is_active = TRUE"}
    ORDER BY c.sort_order ASC, c.id ASC
  `);

  return result.rows.map(mapCategory);
}

export async function getCatalogSeries(options?: {
  includeInactive?: boolean;
  includeCounts?: boolean;
}) {
  const includeInactive = options?.includeInactive ?? false;
  const includeCounts = options?.includeCounts ?? false;

  const result = await dbQuery<SeriesRow>(`
    SELECT
      s.id,
      s.display_code,
      s.category_id,
      c.name AS category_name,
      s.name,
      s.sort_order,
      s.is_active,
      ${
        includeCounts
          ? `(SELECT COUNT(*) FROM products p
              WHERE p.series = s.name
                AND p.storefront_category = c.name)::int AS product_count`
          : `0::int AS product_count`
      }
    FROM catalog_series s
    JOIN catalog_categories c ON c.id = s.category_id
    ${
      includeInactive
        ? ""
        : "WHERE s.is_active = TRUE AND c.is_active = TRUE"
    }
    ORDER BY c.sort_order ASC, c.id ASC, s.sort_order ASC, s.id ASC
  `);

  return result.rows.map(mapSeries);
}

export async function createCatalogCategory(name: string) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("分類名稱不能空白");

  const result = await dbQuery<CategoryRow>(
    `
      WITH next_sort AS (
        SELECT COALESCE(MAX(sort_order), -1) + 1 AS value
        FROM catalog_categories
      )
      INSERT INTO catalog_categories (name, sort_order, is_active, updated_at)
      SELECT $1, next_sort.value, TRUE, NOW()
      FROM next_sort
      RETURNING id, name, sort_order, is_active
    `,
    [cleanName]
  );

  if (!result.rows[0]) throw new Error("分類建立失敗");
  return mapCategory(result.rows[0]);
}

export async function updateCatalogCategoryName(id: number, name: string) {
  const cleanName = name.trim();
  if (!Number.isInteger(id) || id <= 0) throw new Error("分類 ID 無效");
  if (!cleanName) throw new Error("分類名稱不能空白");

  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      const current = await client.query<{ name: string }>(
        `SELECT name FROM catalog_categories WHERE id = $1 FOR UPDATE`,
        [id]
      );
      const oldName = current.rows[0]?.name;
      if (!oldName) throw new Error("找不到這筆分類");

      const result = await client.query<CategoryRow>(
        `UPDATE catalog_categories
         SET name = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, sort_order, is_active`,
        [id, cleanName]
      );

      await client.query(
        `UPDATE products
         SET storefront_category = $2, updated_at = NOW()
         WHERE storefront_category = $1`,
        [oldName, cleanName]
      );

      await client.query(
        `UPDATE bundle_offers SET storefront_category = $2, updated_at = NOW()
         WHERE storefront_category = $1`,
        [oldName, cleanName]
      );

      await client.query("COMMIT");
      return mapCategory(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function updateCatalogCategoryStatus(
  id: number,
  isActive: boolean
) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("分類 ID 無效");

  const result = await dbQuery<CategoryRow>(
    `UPDATE catalog_categories
     SET is_active = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, sort_order, is_active`,
    [id, isActive]
  );

  if (!result.rows[0]) throw new Error("找不到這筆分類");
  return mapCategory(result.rows[0]);
}

export async function updateCatalogCategorySortOrders(
  items: Array<{ id: number; sortOrder: number }>
) {
  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      for (const item of items) {
        if (!Number.isInteger(item.id) || item.id <= 0) {
          throw new Error("分類排序資料無效");
        }
        await client.query(
          `UPDATE catalog_categories
           SET sort_order = $2, updated_at = NOW()
           WHERE id = $1`,
          [item.id, item.sortOrder]
        );
      }
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function deleteCatalogCategory(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("分類 ID 無效");
  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      // Serialize catalog deletion with product membership writes.
      await client.query(`SELECT id FROM products ORDER BY id FOR UPDATE`);
      const cats = await client.query<{id:number|string; name:string; is_active:boolean}>(`SELECT id,name,is_active FROM catalog_categories ORDER BY id FOR UPDATE`);
      const target = cats.rows.find(c=>Number(c.id)===id);
      if (!target) throw new Error("找不到這筆分類");
      const affected = await client.query<{id:number; storefront_category:string|null; series:string}>(`SELECT p.id,p.storefront_category,p.series FROM products p WHERE p.storefront_category=$2 OR (p.storefront_category IS NULL AND p.category=$2) OR EXISTS (SELECT 1 FROM product_catalog_categories l WHERE l.product_id=p.id AND l.category_id=$1)`,[id,target.name]);
      await client.query(`DELETE FROM product_catalog_categories WHERE category_id=$1`,[id]);
      for (const product of affected.rows) {
        const links = await client.query<{category_id:number|string}>(`SELECT category_id FROM product_catalog_categories WHERE product_id=$1`,[product.id]);
        const remaining = cats.rows.filter(c=>Number(c.id)!==id && links.rows.some(l=>Number(l.category_id)===Number(c.id)));
        const next = remaining.find(c=>c.name===product.storefront_category) ?? remaining.find(c=>c.is_active) ?? remaining[0];
        if (!next || next.name!==product.storefront_category) {
          const valid = next && product.series ? await client.query(`SELECT id FROM catalog_series WHERE category_id=$1 AND name=$2`,[next.id,product.series]) : null;
          await client.query(`UPDATE products SET storefront_category=$2,series=$3,updated_at=NOW() WHERE id=$1`,[product.id,next?.name ?? "",valid?.rows.length ? product.series : ""]);
        }
      }
      // Bundle offers have independent text classification. Refuse deletion rather than silently move them.
      const bundles = await client.query(`
        SELECT id FROM bundle_offers WHERE storefront_category=$1
        UNION ALL
        SELECT bundle_offer_id FROM bundle_offer_catalog_categories WHERE category_id=$2
        LIMIT 1`,[target.name,id]);
      if (bundles.rows.length) throw new Error("此分類仍有組合優惠，請先調整組合優惠的分類；商品不需刪除。");
      await client.query(`DELETE FROM catalog_series WHERE category_id=$1`,[id]);
      await client.query(`DELETE FROM catalog_categories WHERE id=$1`,[id]);
      await client.query("COMMIT");
      return true;
    } catch (error) { await client.query("ROLLBACK"); throw error; }
  });
}

export async function createCatalogSeries(categoryId: number, name: string) {
  const cleanName = name.trim();
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new Error("請選擇所屬分類");
  }
  if (!cleanName) throw new Error("細項名稱不能空白");

  const result = await dbQuery<SeriesRow>(
    `
      WITH next_sort AS (
        SELECT COALESCE(MAX(sort_order), -1) + 1 AS value
        FROM catalog_series
        WHERE category_id = $1
      ), next_code AS (
        SELECT nextval('catalog_series_code_seq')::bigint AS value
      ), inserted AS (
        INSERT INTO catalog_series (
          display_code, category_id, name, sort_order, is_active, updated_at
        )
        SELECT
          'S-' || LPAD(next_code.value::text, 3, '0'),
          $1,
          $2,
          next_sort.value,
          TRUE,
          NOW()
        FROM next_sort, next_code
        RETURNING id, display_code, category_id, name, sort_order, is_active
      )
      SELECT inserted.id, inserted.display_code, inserted.category_id,
             c.name AS category_name, inserted.name,
             inserted.sort_order, inserted.is_active
      FROM inserted
      JOIN catalog_categories c ON c.id = inserted.category_id
    `,
    [categoryId, cleanName]
  );

  if (!result.rows[0]) throw new Error("細項建立失敗");
  return mapSeries(result.rows[0]);
}

export async function updateCatalogSeriesName(id: number, name: string) {
  const cleanName = name.trim();
  if (!Number.isInteger(id) || id <= 0) throw new Error("細項 ID 無效");
  if (!cleanName) throw new Error("細項名稱不能空白");

  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      const current = await client.query<{
        name: string;
        category_id: number;
        category_name: string;
      }>(
        `SELECT s.name, s.category_id, c.name AS category_name
         FROM catalog_series s
         JOIN catalog_categories c ON c.id = s.category_id
         WHERE s.id = $1 FOR UPDATE`,
        [id]
      );
      const row = current.rows[0];
      if (!row) throw new Error("找不到這筆細項");

      const result = await client.query<SeriesRow>(
        `WITH updated AS (
           UPDATE catalog_series
           SET name = $2, updated_at = NOW()
           WHERE id = $1
           RETURNING id, display_code, category_id, name, sort_order, is_active
         )
         SELECT updated.id, updated.display_code, updated.category_id, c.name AS category_name,
                updated.name, updated.sort_order, updated.is_active
         FROM updated
         JOIN catalog_categories c ON c.id = updated.category_id`,
        [id, cleanName]
      );

      await client.query(
        `UPDATE products
         SET series = $3, updated_at = NOW()
         WHERE series = $2
           AND storefront_category = $1`,
        [row.category_name, row.name, cleanName]
      );

      await client.query(
        `UPDATE bundle_offers SET series=$3, updated_at=NOW()
         WHERE storefront_category=$1 AND series=$2`,
        [row.category_name, row.name, cleanName]
      );

      await client.query("COMMIT");
      return mapSeries(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function updateCatalogSeriesStatus(id: number, isActive: boolean) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("細項 ID 無效");

  const result = await dbQuery<SeriesRow>(
    `WITH updated AS (
       UPDATE catalog_series
       SET is_active = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING id, display_code, category_id, name, sort_order, is_active
     )
     SELECT updated.id, updated.display_code, updated.category_id, c.name AS category_name,
            updated.name, updated.sort_order, updated.is_active
     FROM updated
     JOIN catalog_categories c ON c.id = updated.category_id`,
    [id, isActive]
  );

  if (!result.rows[0]) throw new Error("找不到這筆細項");
  return mapSeries(result.rows[0]);
}

export async function updateCatalogSeriesSortOrders(
  items: Array<{ id: number; sortOrder: number }>
) {
  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      for (const item of items) {
        if (!Number.isInteger(item.id) || item.id <= 0) {
          throw new Error("細項排序資料無效");
        }
        await client.query(
          `UPDATE catalog_series
           SET sort_order = $2, updated_at = NOW()
           WHERE id = $1`,
          [item.id, item.sortOrder]
        );
      }
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function deleteCatalogSeries(id: number) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("細項 ID 無效");

  return withDbClient(async (client) => {
    await client.query("BEGIN");
    try {
      const series = await client.query<{
        name: string;
        category_name: string;
      }>(
        `SELECT s.name, c.name AS category_name
         FROM catalog_series s
         JOIN catalog_categories c ON c.id = s.category_id
         WHERE s.id = $1 FOR UPDATE`,
        [id]
      );
      const row = series.rows[0];
      if (!row) throw new Error("找不到這筆細項");

      const bundles = await client.query(`SELECT id FROM bundle_offers WHERE storefront_category=$1 AND series=$2 LIMIT 1`,[row.category_name,row.name]);
      if (bundles.rows.length) throw new Error("此細項仍有組合優惠，請先調整組合優惠的細項。");
      await client.query(`UPDATE products SET series='',updated_at=NOW() WHERE series=$1 AND storefront_category=$2`,[row.name,row.category_name]);

      await client.query(`DELETE FROM catalog_series WHERE id = $1`, [id]);
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}


// 相容 Website Studio 舊 API：移動細項到另一個主分類。
export async function updateCatalogSeriesCategory(
  id: number,
  categoryId: number
) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("細項 ID 無效");
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new Error("分類 ID 無效");
  }

  const result = await dbQuery<SeriesRow>(
    `WITH next_sort AS (
       SELECT COALESCE(MAX(sort_order), -1) + 1 AS value
       FROM catalog_series
       WHERE category_id = $2
     ), updated AS (
       UPDATE catalog_series
       SET category_id = $2,
           sort_order = next_sort.value,
           updated_at = NOW()
       FROM next_sort
       WHERE id = $1
       RETURNING id, display_code, category_id, name, sort_order, is_active
     )
     SELECT updated.id, updated.display_code, updated.category_id, c.name AS category_name,
            updated.name, updated.sort_order, updated.is_active
     FROM updated
     JOIN catalog_categories c ON c.id = updated.category_id`,
    [id, categoryId]
  );

  if (!result.rows[0]) throw new Error("找不到這筆細項");
  return mapSeries(result.rows[0]);
}

// 相容 Website Studio 舊 API：依指定 ID 順序更新單一分類內細項。
export async function updateCatalogSeriesSortOrder(
  categoryId: number,
  orderedIds: number[]
) {
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new Error("分類 ID 無效");
  }

  const items = orderedIds.map((id, index) => ({
    id,
    sortOrder: index + 1,
  }));

  return updateCatalogSeriesSortOrders(items);
}


// 相容既有 API：一次取得前台分類與細項。
export async function getStorefrontCatalog(options?: {
  includeInactive?: boolean;
  includeCounts?: boolean;
}) {
  const includeInactive = options?.includeInactive ?? true;
  const includeCounts = options?.includeCounts ?? false;

  const [categories, series] = await Promise.all([
    getCatalogCategories({ includeInactive, includeCounts }),
    getCatalogSeries({ includeInactive, includeCounts }),
  ]);

  return { categories, series };
}

/**
 * 一次取得全部商品與前台分類的關聯。
 * 給分類管理頁使用，避免逐商品 N+1 查詢。
 */
export async function getProductCatalogCategoryAssignments() {
  const result = await dbQuery<{
    product_id: number | string;
    category_id: number | string;
  }>(
    `
      SELECT
        product_id,
        category_id
      FROM product_catalog_categories
      ORDER BY product_id ASC, category_id ASC
    `
  );

  return result.rows
    .map((row) => ({
      productId: Number(row.product_id),
      categoryId: Number(row.category_id),
    }))
    .filter(
      (row) =>
        Number.isInteger(row.productId) &&
        row.productId > 0 &&
        Number.isInteger(row.categoryId) &&
        row.categoryId > 0
    );
}


/**
 * 取得商品目前勾選的前台分類。
 * product_catalog_categories 是商品多分類的正式關聯表。
 */
export async function getProductCatalogCategoryIds(
  productId: number
) {
  if (!Number.isInteger(productId) || productId <= 0) {
    return [];
  }

  const result = await dbQuery<{
    category_id: number | string;
  }>(
    `
      SELECT pcc.category_id
      FROM product_catalog_categories pcc
      JOIN catalog_categories c
        ON c.id = pcc.category_id
      WHERE pcc.product_id = $1
      ORDER BY c.sort_order ASC, c.id ASC
    `,
    [productId]
  );

  return result.rows
    .map((row) => Number(row.category_id))
    .filter(
      (id) => Number.isInteger(id) && id > 0
    );
}


/**
 * 完整取代商品的多分類設定。
 *
 * primaryCategoryName 仍同步寫入 products.storefront_category，
 * 讓既有前台與舊程式在第二階段完成前保持相容。
 *
 * 主要分類一定會自動加入關聯表，不能被漏掉。
 */
export async function replaceProductCatalogCategories(
  productId: number,
  categoryIds: number[],
  primaryCategoryName: string
) {
  const cleanPrimary =
    primaryCategoryName.trim();

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new Error("商品 ID 無效");
  }

  // Empty primary is permitted; selected categories are validated below.

  return withDbClient(async (client) => {
    await client.query("BEGIN");

    try {
      const productResult =
        await client.query<{ id: number }>(
          `
            SELECT id
            FROM products
            WHERE id = $1
            FOR UPDATE
          `,
          [productId]
        );

      if (!productResult.rows[0]) {
        throw new Error("找不到這筆商品");
      }

      const categories = await client.query<{id:number|string;name:string;is_active:boolean}>(`SELECT id,name,is_active FROM catalog_categories ORDER BY sort_order,id FOR SHARE`);
      const uniqueIds = Array.from(new Set(categoryIds.filter(id=>Number.isSafeInteger(id)&&id>0)));
      const selected = categories.rows.filter(c=>uniqueIds.includes(Number(c.id)));
      if (selected.length!==uniqueIds.length) throw new Error("分類不存在，請重新整理");
      const primary = selected.find(c=>c.name===cleanPrimary) ?? selected.find(c=>c.is_active) ?? selected[0];
      const primaryName = primary?.name ?? "";

      for (const categoryId of uniqueIds) {
        const categoryResult =
          await client.query<{ id: number }>(
            `
              SELECT id
              FROM catalog_categories
              WHERE id = $1
              LIMIT 1
            `,
            [categoryId]
          );

        if (!categoryResult.rows[0]) {
          throw new Error(
            `分類 ID #${categoryId} 不存在`
          );
        }
      }

      await client.query(
        `
          UPDATE products
          SET
            storefront_category = $2,
            series = CASE WHEN EXISTS (SELECT 1 FROM catalog_series s JOIN catalog_categories c ON c.id=s.category_id WHERE c.name=$2 AND s.name=products.series) THEN series ELSE '' END,
            updated_at = NOW()
          WHERE id = $1
        `,
        [productId, primaryName]
      );

      await client.query(
        `
          DELETE FROM product_catalog_categories
          WHERE product_id = $1
        `,
        [productId]
      );

      for (const categoryId of uniqueIds) {
        await client.query(
          `
            INSERT INTO product_catalog_categories (
              product_id,
              category_id
            )
            VALUES ($1, $2)
            ON CONFLICT (product_id, category_id)
            DO NOTHING
          `,
          [productId, categoryId]
        );
      }

      await client.query("COMMIT");

      return uniqueIds;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

// UX-10: primary bundle classification plus additional category links.
export async function getBundleCatalogCategoryAssignments(options?: { activeOnly?: boolean }) {
  const result = await dbQuery<{bundle_offer_id: number | string; category_id: number | string; category_name: string}>(`
    SELECT b.id AS bundle_offer_id, c.id AS category_id, c.name AS category_name
    FROM bundle_offers b JOIN catalog_categories c ON c.name=b.storefront_category
    ${options?.activeOnly ? "WHERE c.is_active=TRUE" : ""}
    UNION
    SELECT l.bundle_offer_id, c.id AS category_id, c.name AS category_name
    FROM bundle_offer_catalog_categories l JOIN catalog_categories c ON c.id=l.category_id
    ${options?.activeOnly ? "WHERE c.is_active=TRUE" : ""}
    ORDER BY bundle_offer_id, category_id
  `);
  return result.rows.map(row => ({
    bundleOfferId: Number(row.bundle_offer_id),
    categoryId: Number(row.category_id),
    categoryName: row.category_name,
  }));
}

// General products and bundle offers share one transaction, but IDs remain distinct.
export async function changeCategoryProducts(categoryId: number, productIds: number[], operation: "add" | "remove", bundleOfferIds: number[] = []) {
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0 ||
      !Array.isArray(productIds) || !Array.isArray(bundleOfferIds) ||
      productIds.length + bundleOfferIds.length === 0 || productIds.length + bundleOfferIds.length > 500 ||
      [...productIds, ...bundleOfferIds].some(id => !Number.isSafeInteger(id) || id <= 0) ||
      !["add", "remove"].includes(operation)) throw new Error("分類操作資料無效");
  const ids = [...new Set(productIds)].sort((a,b)=>a-b);
  const offerIds = [...new Set(bundleOfferIds)].sort((a,b)=>a-b);
  return withDbClient(async client => {
    await client.query("BEGIN");
    try {
      const locked = await client.query<{id:number; category:string; storefront_category:string|null; series:string}>(`SELECT id, category, storefront_category, series FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`, [ids]);
      if (locked.rows.length !== ids.length) throw new Error("部分商品不存在，請重新整理");
      const cats = await client.query<{id:string|number; name:string; is_active:boolean}>(`SELECT id,name,is_active FROM catalog_categories ORDER BY id FOR SHARE`);
      const target = cats.rows.find(c=>Number(c.id)===categoryId);
      if (!target || (operation === "add" && !target.is_active)) throw new Error("分類不存在或已停用");
      for (const product of locked.rows) {
        const links = await client.query<{category_id:string|number}>(`SELECT category_id FROM product_catalog_categories WHERE product_id=$1`,[product.id]);
        const membership = new Set(links.rows.map(c=>Number(c.category_id)));
        const primary = cats.rows.find(c=>c.name===product.storefront_category);
        if (operation === "add") membership.add(categoryId); else membership.delete(categoryId);
        const next = primary && membership.has(Number(primary.id)) ? primary : cats.rows.find(c=>membership.has(Number(c.id)) && c.is_active) ?? cats.rows.find(c=>membership.has(Number(c.id)));
        if (!next) {
          await client.query(`UPDATE products SET storefront_category='',series='',updated_at=NOW() WHERE id=$1`,[product.id]);
        } else if (product.storefront_category!==next.name) {
          const validSeries = product.series ? await client.query(`SELECT id FROM catalog_series WHERE category_id=$1 AND name=$2`,[next.id,product.series]) : null;
          await client.query(`UPDATE products SET storefront_category=$2,series=$3,updated_at=NOW() WHERE id=$1`,[product.id,next.name,validSeries?.rows.length ? product.series : ""]);
        }
        if (operation === "remove") await client.query(`DELETE FROM product_catalog_categories WHERE product_id=$1 AND category_id=$2`,[product.id,categoryId]);
        for (const id of membership) await client.query(`INSERT INTO product_catalog_categories(product_id,category_id) VALUES($1,$2) ON CONFLICT(product_id,category_id) DO NOTHING`,[product.id,id]);
      }
      const offers = await client.query<{id: number | string; name: string; storefront_category: string | null; series: string | null; status: string}>(
        `SELECT id,name,storefront_category,series,status FROM bundle_offers
         WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [offerIds]
      );
      if (offers.rows.length !== offerIds.length) throw new Error("部分組合優惠不存在，請重新整理");
      for (const offer of offers.rows) {
        const primary = offer.storefront_category?.trim();
        if (operation === "add") {
          if (!primary) {
            const validSeries = offer.series && await client.query(
              `SELECT id FROM catalog_series WHERE category_id=$1 AND name=$2`, [categoryId, offer.series]
            );
            await client.query(`UPDATE bundle_offers SET storefront_category=$2, series=$3, updated_at=NOW() WHERE id=$1`,
              [offer.id, target.name, validSeries && validSeries.rows.length ? offer.series : null]);
            await client.query(`DELETE FROM bundle_offer_catalog_categories WHERE bundle_offer_id=$1 AND category_id=$2`, [offer.id, categoryId]);
          } else if (primary !== target.name) {
            await client.query(`INSERT INTO bundle_offer_catalog_categories(bundle_offer_id,category_id)
              VALUES($1,$2) ON CONFLICT(bundle_offer_id,category_id) DO NOTHING`, [offer.id, categoryId]);
          }
        } else {
          await client.query(`DELETE FROM bundle_offer_catalog_categories WHERE bundle_offer_id=$1 AND category_id=$2`, [offer.id, categoryId]);
          if (primary === target.name) {
            const remaining = await client.query<{id: number | string; name: string}>(
              `SELECT c.id,c.name FROM bundle_offer_catalog_categories l JOIN catalog_categories c ON c.id=l.category_id
               WHERE l.bundle_offer_id=$1 AND c.is_active=TRUE ORDER BY c.sort_order,c.id LIMIT 1`, [offer.id]);
            const next = remaining.rows[0];
            if (!next && offer.status === "active") {
              throw new Error(`「${offer.name}」仍在上架中，請先加入另一個啟用分類，再移除主分類。`);
            }
            const validSeries = next && offer.series && await client.query(
              `SELECT id FROM catalog_series WHERE category_id=$1 AND name=$2`, [next.id, offer.series]
            );
            await client.query(`UPDATE bundle_offers SET storefront_category=$2, series=$3, updated_at=NOW() WHERE id=$1`,
              [offer.id, next?.name ?? null, validSeries && validSeries.rows.length ? offer.series : null]);
            if (next) await client.query(`DELETE FROM bundle_offer_catalog_categories WHERE bundle_offer_id=$1 AND category_id=$2`, [offer.id, next.id]);
          }
        }
      }
      await client.query("COMMIT");
    } catch(error) { await client.query("ROLLBACK"); throw error; }
  });
}
