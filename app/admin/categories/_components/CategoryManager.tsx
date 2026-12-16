"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CatalogCategory,
  CatalogSeries,
} from "../../../../lib/catalog-repository";
import {
  changeCategoryProductsAction,
  changeCategoryStatusAction,
  changeSeriesStatusAction,
  createCategoryAction,
  createSeriesAction,
  deleteCategoryAction,
  deleteSeriesAction,
  renameCategoryAction,
  renameSeriesAction,
  saveCategoryOrderAction,
  saveSeriesOrderAction,
} from "../actions";
import styles from "./category-manager.module.css";

type CategoryProduct = {
  targetType: "product" | "bundle_offer";
  id: number;
  displayCode: string;
  name: string;
  category: string;
  storefrontCategory: string;
  catalogCategoryIds: number[];
  series: string;
  status: string;
};

type Props = {
  categories: CatalogCategory[];
  series: CatalogSeries[];
  products: CategoryProduct[];
};

function contentKey(item: CategoryProduct) {
  return `${item.targetType}:${item.id}`;
}

function productStatusLabel(status: string) {
  switch (status) {
    case "active":
      return "上架中";
    case "inactive":
      return "下架";
    case "coming_soon":
      return "新品預告";
    case "sold_out":
      return "售罄";
    default:
      return status || "—";
  }
}

function orderLabel(index: number) {
  return String(index + 1).padStart(2, "0");
}

function moveItem<T>(items: T[], from: number, to: number) {
  if (from === to || to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function CategoryManager({
  categories,
  series,
  products,
}: Props) {
  const router = useRouter();
  const [localCategories, setLocalCategories] = useState(categories);
  const [localSeries, setLocalSeries] = useState(series);
  const [expandedId, setExpandedId] = useState<number | null>(
    categories[0]?.id ?? null
  );
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newSeriesName, setNewSeriesName] = useState("");
  const [dragCategoryId, setDragCategoryId] = useState<number | null>(null);
  const [dragSeriesId, setDragSeriesId] = useState<number | null>(null);
  const [pickerId, setPickerId] = useState<number|null>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [contentType, setContentType] = useState<"all" | "product" | "bundle_offer">("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    setLocalSeries(series);
  }, [series]);

  const seriesByCategory = useMemo(() => {
    const map = new Map<number, CatalogSeries[]>();
    for (const item of localSeries) {
      const list = map.get(item.categoryId) ?? [];
      list.push(item);
      map.set(item.categoryId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    }
    return map;
  }, [localSeries]);

  const productsByCategory = useMemo(() => {
    const map =
      new Map<number, CategoryProduct[]>();

    for (const product of products) {
      const categoryIds =
        new Set(
          product.catalogCategoryIds.filter(
            (id) =>
              Number.isInteger(id) &&
              id > 0
          )
        );

      // Empty membership is intentional; never restore legacy category text.

      for (const categoryId of categoryIds) {
        const list =
          map.get(categoryId) ?? [];

        if (
          !list.some(
            (item) =>
              contentKey(item) === contentKey(product)
          )
        ) {
          list.push(product);
        }

        map.set(categoryId, list);
      }
    }

    for (const list of map.values()) {
      list.sort((a, b) =>
        a.displayCode.localeCompare(
          b.displayCode,
          "zh-TW",
          { numeric: true }
        )
      );
    }

    return map;
  }, [categories, products]);

  function run(task: () => Promise<unknown>, success: string) {
    setMessage("");
    setError("");
    startTransition(async () => {
      try {
        await task();
        setMessage(success);
        router.refresh();
      } catch (taskError) {
        setError(taskError instanceof Error ? taskError.message : "操作失敗");
      }
    });
  }

  function reorderCategories(fromId: number, toId: number) {
    const from = localCategories.findIndex((item) => item.id === fromId);
    const to = localCategories.findIndex((item) => item.id === toId);
    if (from < 0 || to < 0 || from === to) return;

    const next = moveItem(localCategories, from, to).map((item, index) => ({
      ...item,
      sortOrder: index + 1,
    }));
    setLocalCategories(next);
    run(
      () =>
        saveCategoryOrderAction(
          next.map((item) => ({ id: item.id, sortOrder: item.sortOrder }))
        ),
      "分類順序已儲存"
    );
  }

  function reorderSeries(categoryId: number, fromId: number, toId: number) {
    const categorySeries = seriesByCategory.get(categoryId) ?? [];
    const from = categorySeries.findIndex((item) => item.id === fromId);
    const to = categorySeries.findIndex((item) => item.id === toId);
    if (from < 0 || to < 0 || from === to) return;

    const reordered = moveItem(categorySeries, from, to).map((item, index) => ({
      ...item,
      sortOrder: index + 1,
    }));
    const replacement = new Map(reordered.map((item) => [item.id, item]));
    setLocalSeries((current) =>
      current.map((item) => replacement.get(item.id) ?? item)
    );
    run(
      () =>
        saveSeriesOrderAction(
          reordered.map((item) => ({ id: item.id, sortOrder: item.sortOrder }))
        ),
      "細項順序已儲存"
    );
  }

  function createCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    const form = new FormData();
    form.set("name", name);
    run(async () => {
      await createCategoryAction(form);
      setNewCategoryName("");
    }, "分類已建立");
  }

  function createSeries(categoryId: number) {
    const name = newSeriesName.trim();
    if (!name) return;
    const form = new FormData();
    form.set("categoryId", String(categoryId));
    form.set("name", name);
    run(async () => {
      await createSeriesAction(form);
      setNewSeriesName("");
    }, "細項已建立");
  }

  return (
    <section className={styles.manager}>
      <div className={styles.toolbar}>
        <div>
          <span>MAIN CATEGORIES</span>
          <h2>{localCategories.length} 個主分類</h2>
          <p>拖曳卡片即可調整前台漢堡選單順序。</p>
        </div>

        <div className={styles.createRow}>
          <input
            value={newCategoryName}
            onChange={(event) => setNewCategoryName(event.target.value)}
            placeholder="新增主分類名稱"
            disabled={isPending}
          />
          <button type="button" onClick={createCategory} disabled={isPending}>
            ＋ 新增分類
          </button>
        </div>
      </div>

      {message ? <p className={styles.success}>✓ {message}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.categoryList}>
        {localCategories.map((category, categoryIndex) => {
          const children =
            seriesByCategory.get(category.id) ?? [];

          const categoryProducts =
            productsByCategory.get(category.id) ?? [];

          const expanded =
            expandedId === category.id;

          return (
            <article
              key={category.id}
              className={`${styles.categoryCard} ${
                category.isActive ? "" : styles.inactive
              }`}
              draggable={!isPending}
              onDragStart={() => setDragCategoryId(category.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragCategoryId) reorderCategories(dragCategoryId, category.id);
                setDragCategoryId(null);
              }}
            >
              <div className={styles.categoryHead}>
                <button
                  type="button"
                  className={styles.dragHandle}
                  title="拖曳排序"
                  aria-label="拖曳排序"
                >
                  ⋮⋮
                </button>

                <span className={styles.order}>{orderLabel(categoryIndex)}</span>

                <button
                  type="button"
                  className={styles.categoryName}
                  onClick={() => setExpandedId(expanded ? null : category.id)}
                >
                  <strong>{category.name}</strong>
                  <small>
                    {children.length} 個細項・{categoryProducts.length} 個內容
                  </small>
                </button>

                <span
                  className={`${styles.status} ${
                    category.isActive ? styles.active : ""
                  }`}
                >
                  {category.isActive ? "啟用中" : "已停用"}
                </span>

                <div className={styles.actions}>
                  <button
                    type="button"
                    onClick={() => {
                      const name = window.prompt("新的分類名稱", category.name);
                      if (!name?.trim()) return;
                      const form = new FormData();
                      form.set("id", String(category.id));
                      form.set("name", name);
                      run(() => renameCategoryAction(form), "分類名稱已更新");
                    }}
                  >
                    改名
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const form = new FormData();
                      form.set("id", String(category.id));
                      form.set("isActive", String(!category.isActive));
                      run(
                        () => changeCategoryStatusAction(form),
                        category.isActive ? "分類已停用" : "分類已啟用"
                      );
                    }}
                  >
                    {category.isActive ? "停用" : "啟用"}
                  </button>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `確定刪除「${category.name}」？\n將移除所屬細項及分類關聯，商品本身會保留。`
                        )
                      )
                        return;
                      const form = new FormData();
                      form.set("id", String(category.id));
                      run(() => deleteCategoryAction(form), "分類已刪除");
                    }}
                  >
                    刪除
                  </button>
                  <button
                    type="button"
                    className={styles.expandButton}
                    onClick={() => setExpandedId(expanded ? null : category.id)}
                  >
                    {expanded ? "收合" : "細項"}
                  </button>
                </div>
              </div>

              {expanded && (
                <div className={styles.seriesPanel}>
                  <div className={styles.seriesTitle}>
                    <div>
                      <strong>{category.name}・分類細項</strong>
                      <span>可新增、改名、停用、刪除及拖曳排序</span>
                    </div>
                    <div className={styles.createRow}>
                      <input
                        value={newSeriesName}
                        onChange={(event) => setNewSeriesName(event.target.value)}
                        placeholder="新增細項，例如：龍血系列"
                      />
                      <button type="button" onClick={() => createSeries(category.id)}>
                        ＋ 新增細項
                      </button>
                    </div>
                  </div>

                  <div className={styles.seriesList}>
                    <div className={`${styles.seriesRow} ${styles.allRow}`}>
                      <span className={styles.order}>01</span>
                      <strong>全部</strong>
                      <small>固定入口，不需要另外建立</small>
                    </div>

                    {children.map((item, index) => (
                      <div
                        key={item.id}
                        className={`${styles.seriesRow} ${
                          item.isActive ? "" : styles.inactive
                        }`}
                        draggable={!isPending}
                        onDragStart={() => setDragSeriesId(item.id)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => {
                          if (dragSeriesId) {
                            reorderSeries(category.id, dragSeriesId, item.id);
                          }
                          setDragSeriesId(null);
                        }}
                      >
                        <button type="button" className={styles.dragHandle}>⋮⋮</button>
                        <span className={styles.order}>{orderLabel(index + 1)}</span>
                        <strong>
                          <span style={{ color: "#8b2d40", marginRight: 8 }}>
                            {item.displayCode}
                          </span>
                          {item.name}
                        </strong>
                        <small>{(item.productCount ?? 0) + categoryProducts.filter(p => p.targetType === "bundle_offer" && p.storefrontCategory === category.name && p.series === item.name).length} 個內容</small>
                        <span
                          className={`${styles.status} ${
                            item.isActive ? styles.active : ""
                          }`}
                        >
                          {item.isActive ? "啟用" : "停用"}
                        </span>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            onClick={() => {
                              const name = window.prompt(
                                "新的細項名稱",
                                item.name
                              );
                              if (!name?.trim()) return;
                              const form = new FormData();
                              form.set("id", String(item.id));
                              form.set("name", name);
                              run(() => renameSeriesAction(form), "細項名稱已更新");
                            }}
                          >
                            改名
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const form = new FormData();
                              form.set("id", String(item.id));
                              form.set("isActive", String(!item.isActive));
                              run(
                                () => changeSeriesStatusAction(form),
                                item.isActive ? "細項已停用" : "細項已啟用"
                              );
                            }}
                          >
                            {item.isActive ? "停用" : "啟用"}
                          </button>
                          <button
                            type="button"
                            className={styles.deleteButton}
                            onClick={() => {
                              if (
                                !window.confirm(
                                  `確定刪除「${item.name}」？\n將解除商品細項設定，商品本身會保留。`
                                )
                              )
                                return;
                              const form = new FormData();
                              form.set("id", String(item.id));
                              run(() => deleteSeriesAction(form), "細項已刪除");
                            }}
                          >
                            刪除
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      marginTop: 22,
                      paddingTop: 18,
                      borderTop: "1px solid #eadfe1",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 16,
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <strong>
                          {category.name}・分類商品
                        </strong>

                        <div
                          style={{
                            marginTop: 4,
                            color: "#8a7479",
                            fontSize: 13,
                          }}
                        >
                          可直接加入一般商品與組合優惠，解除分類關聯不會刪除商品。組合優惠可保留原主分類。
                        </div>
                      </div>

                      <strong
                        style={{
                          color: "#8b2940",
                        }}
                      >
                        {categoryProducts.length} 件
                      </strong>
                    </div>

                    <button type="button" disabled={isPending || !category.isActive} onClick={()=>{setPickerId(pickerId===category.id?null:category.id);setQuery("");setPicked([]);setContentType("all");}}>＋ 新增商品／組合</button>
                    {pickerId===category.id && <div style={{display:"grid",gap:8,padding:12,margin:"12px 0",border:"1px solid #E5D9C7",borderRadius:10,background:"#FFFCF7"}}>
                      <select aria-label="內容類型" value={contentType} disabled={isPending} onChange={e => setContentType(e.target.value as typeof contentType)}>
                        <option value="all">類型：全部</option>
                        <option value="product">類型：一般商品</option>
                        <option value="bundle_offer">類型：組合優惠</option>
                      </select>
                      <input aria-label="搜尋現有商品或組合優惠" placeholder="搜尋商品或組合優惠名稱／編號" value={query} onChange={e=>setQuery(e.target.value)} />
                      <div style={{maxHeight:320,overflowY:"auto",display:"grid",gap:8}}>
                        {products.filter(p => !categoryProducts.some(c => contentKey(c) === contentKey(p)) &&
                          (contentType === "all" || p.targetType === contentType) &&
                          `${p.displayCode} ${p.name}`.toLowerCase().includes(query.trim().toLowerCase()))
                          .map(p => <label key={contentKey(p)} style={{display:"flex",alignItems:"center",gap:8}}>
                            <input type="checkbox" checked={picked.includes(contentKey(p))} disabled={isPending}
                              onChange={e => setPicked(old => e.target.checked ? [...old,contentKey(p)] : old.filter(key => key !== contentKey(p)))}/>
                            {p.targetType === "bundle_offer" ? "[組合優惠]" : "[一般商品]"} {p.displayCode} {p.name}（{productStatusLabel(p.status)}）
                          </label>)}
                      </div>
                      <button type="button" disabled={isPending||!picked.length} onClick={() => run(async () => {
                        const selected = products.filter(p => picked.includes(contentKey(p)));
                        await changeCategoryProductsAction(category.id,
                          selected.filter(p => p.targetType === "product").map(p => p.id), "add",
                          selected.filter(p => p.targetType === "bundle_offer").map(p => p.id));
                        setPickerId(null); setPicked([]);
                      }, "內容已加入分類")}>加入已選 {picked.length} 件內容</button>
                    </div>}
                    {categoryProducts.length === 0 ? (
                      <div
                        style={{
                          padding: "16px 18px",
                          border: "1px dashed #decfd2",
                          borderRadius: 12,
                          background: "#fff",
                          color: "#8a7479",
                        }}
                      >
                        此分類目前沒有商品
                      </div>
                    ) : (
                      <div
                        style={{
                          border: "1px solid #eadfe1",
                          borderRadius: 12,
                          background: "#fff",
                          overflow: "hidden",
                        }}
                      >
                        {categoryProducts.map(
                          (product) => (
                            <div
                              key={contentKey(product)}
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "80px minmax(0, 1fr) minmax(0, 120px) 76px 60px",
                                gap: 14,
                                alignItems: "center",
                                minHeight: 54,
                                padding: "10px 16px",
                                borderBottom:
                                  "1px solid #f1e8ea",
                              }}
                            >
                              <strong
                                style={{
                                  color: "#8b2940",
                                  fontSize: 13,
                                }}
                              >
                                {product.displayCode}
                              </strong>

                              <strong>
                                {product.name}
                                {product.targetType === "bundle_offer" && (
                                  <small style={{display:"block",color:"#8b2940"}}>
                                    組合優惠・{product.storefrontCategory === category.name ? "主分類" : "附加分類"}
                                  </small>
                                )}
                              </strong>

                              <span
                                style={{
                                  color: "#756469",
                                  fontSize: 13,
                                }}
                              >
                                {product.targetType === "bundle_offer" && product.storefrontCategory !== category.name
                                  ? "—" : product.series || "未指定系列"}
                              </span>

                              <span
                                style={{
                                  color: "#756469",
                                  fontSize: 13,
                                }}
                              >
                                {productStatusLabel(
                                  product.status
                                )}
                              </span>
                              <button type="button" className={styles.deleteButton} disabled={isPending} onClick={()=>{if(window.confirm(`將「${product.name}」從此分類移除？商品本身會保留。`)) run(()=>changeCategoryProductsAction(category.id,product.targetType === "product" ? [product.id] : [],"remove",product.targetType === "bundle_offer" ? [product.id] : []),"內容已移除分類");}}>移除</button>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className={styles.helpBox}>
        <strong>刪除安全規則</strong>
        <span>移除分類或細項不會刪除商品；若仍有組合優惠使用該分類或細項，須先調整組合優惠設定。</span>
      </div>
    </section>
  );
}
