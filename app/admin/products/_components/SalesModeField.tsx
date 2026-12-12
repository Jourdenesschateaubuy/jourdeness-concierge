"use client";
import type { ProductSalesMode } from "../../../../lib/product-sales-mode";
export default function SalesModeField({ value, onChange, disabled = false }: {
  value: ProductSalesMode; onChange: (value: ProductSalesMode) => void; disabled?: boolean;
}) {
  return <label style={{ display: "grid", gap: 8, gridColumn: "1 / -1", padding: 12, border: "1px solid var(--luxury-border)", borderRadius: 12, background: "var(--luxury-bg)" }}>
    <span>商品銷售模式</span>
    <select name="salesMode" value={value} disabled={disabled} onChange={event => onChange(event.target.value === "retail" ? "retail" : "display_only")}>
      <option value="retail">一般零售商品</option>
      <option value="display_only">僅展示商品（SPA）</option>
    </select>
    <small>{value === "display_only" ? "內部價格保留；G7 權限防護完成前暫不開放儲存此模式。" : "公開價格及購買功能仍依上架狀態判斷。"}</small>
  </label>;
}
