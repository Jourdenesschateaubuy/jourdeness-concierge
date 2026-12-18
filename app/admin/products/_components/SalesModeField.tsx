"use client";
import type { ProductSalesMode } from "../../../../lib/product-sales-mode";

// UX11: determine the mode at creation; do not expose internal prices by switching modes.
export default function SalesModeField({ value }: {
  value: ProductSalesMode; onChange: (value: ProductSalesMode) => void; disabled?: boolean;
}) {
  return <div style={{ display: "grid", gap: 8, gridColumn: "1 / -1", padding: 12, border: "1px solid var(--luxury-border)", borderRadius: 12, background: "var(--luxury-bg)" }}>
    <span>商品銷售模式</span>
    <input type="hidden" name="salesMode" value={value} />
    <strong>{value === "display_only" ? "SPA 商品" : "一般零售商品"}</strong>
    <small>{value === "display_only" ? "價格預設不公開。開啟公開價格後，上架中的商品可加入購物車。請另行檢查圖片與文案。" : "公開價格及購買功能仍依上架狀態判斷。新增 SPA 商品請由 SPA 商品管理建立。"}</small>
  </div>;
}
